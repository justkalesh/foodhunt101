import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleCollegeEmail } from '../server/collegeEmail.js';

// A small in-memory stand-in for the two tables the server uses
let users: any[], codes: any[], inbox: { to: string; code: string }[];
const db: any = {
  auth: { getUser: async (t: string) => ({ data: { user: users.some(u => u.id === t) ? { id: t } : null } }) },
  from(table: string) {
    const rows = table === 'users' ? users : codes;
    const tests: ((r: any) => boolean)[] = [];
    let op = 'select', body: any, one = false;
    const q: any = {
      select: () => q, limit: () => q, maybeSingle: () => (one = true, q),
      insert: (b: any) => (op = 'insert', body = b, q), update: (b: any) => (op = 'update', body = b, q),
      eq: (k: string, v: any) => (tests.push(r => r[k] === v), q), neq: (k: string, v: any) => (tests.push(r => r[k] !== v), q), gt: (k: string, v: any) => (tests.push(r => r[k] > v), q),
      then: (ok: any) => Promise.resolve().then(() => {
        const clash = { data: null, error: { code: '23505' } };
        let hit = rows.filter(r => tests.every(t => t(r)));
        if (op === 'insert') { if (rows.some(r => r.user_id === body.user_id)) return clash; hit = [{ ...body }]; rows.push(hit[0]); }
        if (op === 'update') {
          if (body.verified_at && hit.some(h => rows.some(r => r !== h && r.email === h.email && r.verified_at))) return clash;
          hit.forEach(r => Object.assign(r, body));
        }
        const data = hit.map(r => ({ ...r }));
        return { data: one ? data[0] ?? null : data, error: null };
      }).then(ok),
    };
    return q;
  },
};
const env = { SUPABASE_SERVICE_ROLE_KEY: 'test-secret', VITE_SUPABASE_URL: 'http://test' };
const mail = async (_: any, to: string, code: string) => { inbox.push({ to, code }); };
const call = async (action: string, who: string, body: any, opts: any = {}) => {
  const res = await handleCollegeEmail(action, new Request('http://x', { method: 'POST', headers: { Authorization: `Bearer ${who}` }, body: JSON.stringify(body) }), env, { db, mail, on: true, ...opts });
  return { status: res.status, ...(await res.json()) };
};
const last = () => inbox[inbox.length - 1].code;
const wrong = (c: string) => (c === '000000' ? '111111' : '000000');
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const MIN = 60_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  users = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, is_verified: false, is_disabled: id === 'e' }));
  codes = []; inbox = [];
});

describe('LPU email verification', () => {
  it('gives the badge for the right code, and never returns or stores the code itself', async () => {
    const sent = await call('send', 'a', { email: '  Asha.1234@LPU.in ' });
    expect(sent.status).toBe(200);
    expect(inbox[0].to).toBe('asha.1234@lpu.in');
    expect(JSON.stringify([sent, codes])).not.toContain(last());
    expect((await call('verify', 'a', { code: last() })).status).toBe(200);
    expect(users[0].is_verified).toBe(true);
  });

  it('does nothing while the feature is switched off', async () => {
    expect((await call('send', 'a', { email: 'a@lpu.in' }, { on: false })).status).toBe(503);
    expect((await call('verify', 'a', { code: '123456' }, { on: false })).status).toBe(503);
    expect(inbox).toHaveLength(0);
    expect(codes).toHaveLength(0);
  });

  it('refuses addresses that are not a plain @lpu.in one', async () => {
    for (const email of ['a@gmail.com', 'a@lpu.in.evil.com', 'a@evil.com,b@lpu.in', 'a+1@lpu.in', 'a@sub.lpu.in', 'a@lpu.in\nb@x.com', '@lpu.in', '', null, { x: 1 }])
      expect((await call('send', 'a', { email })).status).toBe(400);
    expect(inbox).toHaveLength(0);
  });

  it('needs a signed-in, active account, and ignores any user id in the request', async () => {
    expect((await call('send', 'nobody', { email: 'a@lpu.in' })).status).toBe(401);
    expect((await call('send', 'e', { email: 'a@lpu.in' })).status).toBe(403);
    await call('send', 'a', { email: 'a@lpu.in' });
    expect((await call('verify', 'b', { code: last(), user_id: 'a' })).status).toBe(400);
    expect(users.some(u => u.is_verified)).toBe(false);
  });

  it('stops after five wrong tries, even with the right code', async () => {
    await call('send', 'a', { email: 'a@lpu.in' });
    for (let i = 0; i < 5; i++) await call('verify', 'a', { code: wrong(last()) });
    expect((await call('verify', 'a', { code: last() })).status).toBe(429);
    expect(users[0].is_verified).toBe(false);
  });

  it('counts guesses sent all at once', async () => {
    await call('send', 'a', { email: 'a@lpu.in' });
    await Promise.all(Array.from({ length: 50 }, () => call('verify', 'a', { code: wrong(last()) })));
    expect(codes[0].attempts).toBeLessThanOrEqual(5);
  });

  it('expires codes after ten minutes, and a new code replaces the old one', async () => {
    await call('send', 'a', { email: 'a@lpu.in' });
    const old = last();
    later(10 * MIN + 1);
    expect((await call('verify', 'a', { code: old })).restart).toBe(true);
    await call('send', 'a', { email: 'a@lpu.in' });
    if (last() !== old) expect((await call('verify', 'a', { code: old })).status).toBe(400);
    expect((await call('verify', 'a', { code: last() })).status).toBe(200);
  });

  it('limits how often codes are sent', async () => {
    const together = await Promise.all([1, 2, 3].map(() => call('send', 'a', { email: 'a@lpu.in' })));
    expect(together.filter(r => r.status === 200)).toHaveLength(1);
    expect((await call('send', 'a', { email: 'a@lpu.in' })).status).toBe(429);
    for (let i = 0; i < 4; i++) { later(MIN + 1); expect((await call('send', 'a', { email: 'a@lpu.in' })).status).toBe(200); }
    later(MIN + 1);
    expect((await call('send', 'a', { email: 'a@lpu.in' })).status).toBe(429);
    later(24 * 60 * MIN);
    expect((await call('send', 'a', { email: 'a@lpu.in' })).status).toBe(200);
  });

  it('lets one LPU email verify only one account', async () => {
    await call('send', 'a', { email: 'a@lpu.in' }); const one = last();
    await call('send', 'b', { email: 'a@lpu.in' }); const two = last();
    expect((await call('verify', 'a', { code: one })).status).toBe(200);
    expect((await call('verify', 'b', { code: two })).status).toBe(409);
    expect(users[1].is_verified).toBe(false);
  });

  it('stops several accounts flooding one inbox', async () => {
    for (const who of ['a', 'b', 'c']) await call('send', who, { email: 'x@lpu.in' });
    expect((await call('send', 'd', { email: 'x@lpu.in' })).status).toBe(429);
  });

  it('allows another try when the email could not be sent, without using up a code', async () => {
    const broken = async () => { throw new Error('down'); };
    for (let i = 0; i < 6; i++) expect((await call('send', 'a', { email: 'a@lpu.in' }, { mail: broken })).status).toBe(503);
    expect((await call('send', 'a', { email: 'a@lpu.in' })).status).toBe(200);
  });

  it('tells people to come back tomorrow once the day is full', async () => {
    codes = Array.from({ length: 90 }, (_, i) => ({ user_id: `x${i}`, email: `x${i}@lpu.in`, sends: 5, sent_at: new Date().toISOString(), window_start: new Date().toISOString() }));
    const res = await call('send', 'a', { email: 'a@lpu.in' });
    expect(res).toMatchObject({ status: 429, full: true });
    expect(res.message).toContain('24 hours');
    expect(inbox).toHaveLength(0);
    later(24 * 60 * MIN + 1);
    expect((await call('send', 'a', { email: 'a@lpu.in' })).status).toBe(200);
  });

  it('says the same when Gmail reports its own limit, without using up a code', async () => {
    const gmail = async () => { throw Object.assign(new Error('Message failed'), { response: '550-5.4.5 Daily user sending limit exceeded.' }); };
    for (let i = 0; i < 7; i++) expect(await call('send', 'a', { email: 'a@lpu.in' }, { mail: gmail })).toMatchObject({ status: 429, full: true });
    expect((await call('send', 'a', { email: 'a@lpu.in' })).status).toBe(200);
  });
});
