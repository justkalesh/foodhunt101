import { beforeEach, describe, expect, it, vi } from 'vitest';

// A tiny in-memory stand-in for the three tables involved
const db: Record<string, any[]> = {};
vi.mock('../services/supabase', () => ({
  supabase: {
    from(table: string) {
      const tests: ((r: any) => boolean)[] = [];
      let head = false, order: string | null = null;
      const q: any = {
        select: (_: string, o: any = {}) => (head = !!o.head, q),
        eq: (k: string, v: any) => (tests.push(r => r[k] === v), q),
        in: (k: string, v: any[]) => (tests.push(r => v.includes(r[k])), q),
        not: (k: string, _op: string, list: string) => (tests.push(r => !list.slice(1, -1).split(',').includes(r[k])), q),
        contains: (k: string, v: any[]) => (tests.push(r => v.every(x => r[k].includes(x))), q),
        order: (k: string) => (order = k, q),
        then: (ok: any) => Promise.resolve().then(() => {
          const rows = (db[table] || []).filter(r => tests.every(t => t(r)));
          return head ? { data: null, count: rows.length, error: null } : { data: rows.map(r => ({ ...r })), error: null };
        }).then(ok),
      };
      return q;
    },
  },
}));

const { api, hiddenUntilAccepted } = await import('../services/mockDatabase');

const chat = (id: string, a: string, b: string) => ({ id, participants: [a, b], updated_at: id });
const msg = (id: string, conversation_id: string, sender_id: string, request_id?: string) => ({ id, conversation_id, sender_id, request_id, content: id, created_at: id });

beforeEach(() => {
  // asker asked host1 (new chat) and host2 (they had talked before); host3 already accepted
  db.split_join_requests = [
    { id: 'r1', requester_id: 'asker', status: 'pending', split_id: 's1' },
    { id: 'r2', requester_id: 'asker', status: 'pending', split_id: 's2' },
    { id: 'r3', requester_id: 'asker', status: 'accepted', split_id: 's3' },
  ];
  db.conversations = [chat('c1', 'asker', 'host1'), chat('c2', 'asker', 'host2'), chat('c3', 'asker', 'host3')];
  db.messages = [
    msg('m1', 'c1', 'asker', 'r1'),
    msg('m0', 'c2', 'host2'), msg('m2', 'c2', 'asker', 'r2'),
    msg('m3', 'c3', 'asker', 'r3'), msg('m4', 'c3', 'host3'),
  ];
  db.meal_splits = [];
});

describe('join requests stay hidden from the asker until accepted', () => {
  it('hides chats the request created, and the request inside older chats', async () => {
    const hidden = await hiddenUntilAccepted('asker');
    expect([...hidden.chats]).toEqual(['c1']);
    expect([...hidden.messages].sort()).toEqual(['m1', 'm2']);
  });

  it('keeps them out of the inbox list and the unread count', async () => {
    const res = await api.messages.getInbox('asker');
    expect(res.data!.map(c => c.id).sort()).toEqual(['c2', 'c3']);
  });

  it('hides the request inside an older chat, but shows accepted ones', async () => {
    expect((await api.messages.getChat('c2', 'asker')).data!.map(m => m.id)).toEqual(['m0']);
    expect((await api.messages.getChat('c3', 'asker')).data!.map(m => m.id)).toEqual(['m3', 'm4']);
    expect((await api.messages.getChat('c1', 'asker')).data).toEqual([]);
  });

  it('shows the host everything straight away', async () => {
    expect((await api.messages.getInbox('host1')).data!.map(c => c.id)).toEqual(['c1']);
    expect((await api.messages.getChat('c1', 'host1')).data!.map(m => m.id)).toEqual(['m1']);
  });

  it('shows everything once the host accepts', async () => {
    db.split_join_requests[0].status = 'accepted';
    db.messages.push(msg('m5', 'c1', 'host1'));
    expect((await api.messages.getInbox('asker')).data!.map(c => c.id)).toContain('c1');
    expect((await api.messages.getChat('c1', 'asker')).data!.map(m => m.id)).toEqual(['m1', 'm5']);
  });
});
