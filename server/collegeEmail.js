// Verifies students with a code sent to their @lpu.in email.
// Used by the Cloudflare functions in functions/api/college-email and by the local dev server.
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { LPU_VERIFICATION_ON } from './switches.js';

const MINUTE = 60_000, DAY = 24 * 60 * MINUTE;
const CODE_LIFE = 10 * MINUTE, RESEND_WAIT = MINUTE;
const MAX_SENDS = 5, MAX_TRIES = 5, MAX_OTHERS = 3;
// Gmail stops an account at about 500 emails a day. Stop a little earlier, so the account can still send its other mail.
const MAX_PER_DAY = 450;
// No "+": name+1@lpu.in lands in the same inbox, so it could verify several accounts
const COLLEGE_EMAIL = /^[a-z0-9][a-z0-9._-]{0,63}@lpu\.in$/;

const reply = (status, message, extra = {}) =>
  new Response(JSON.stringify({ success: status === 200, message, ...extra }), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const full = () => reply(429, 'We’ve had too many verification requests today. Please try again in 24 hours.', { full: true });
const gmailIsFull = error => /\b[45]\.4\.5\b|sending (limit|quota)|too many (messages|recipients)/i.test(`${error?.response || ''} ${error?.message || ''}`);

const must = ({ data, error, count }) => { if (error) throw error; return data ?? count; };

const newCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');

async function hash(secret, userId, code) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`college-email:${userId}:${code}`));
  return Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, '0')).join('');
}

// Sends from our own Gmail account, signed in with an app password
async function sendCode(env, to, code) {
  const user = env.GMAIL_USER, pass = (env.GMAIL_APP_PASSWORD || '').replace(/\s/g, '');
  if (!user || !pass) {
    if (env.SHOW_CODES !== 'true') throw new Error('GMAIL_USER or GMAIL_APP_PASSWORD is missing');
    console.log(`[college email] Gmail isn't set up, so nothing was sent. Code for ${to}: ${code}`);
    return 'printed';
  }
  const gmail = nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 20_000,
  });
  const sent = await gmail.sendMail({
    from: { name: 'Food-Hunt', address: user },
    to,
    subject: `${code} is your Food-Hunt code`,
    text: `Your Food-Hunt code is ${code}\n\nEnter it in the app to verify that you study at LPU. It works for 10 minutes.\n\nDidn't ask for this? Ignore this email, and don't share the code with anyone.`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#16245c;max-width:440px"><p>Enter this code in Food-Hunt to verify that you study at LPU:</p><p style="font-size:34px;font-weight:bold;letter-spacing:6px;margin:20px 0">${code}</p><p>It works for 10 minutes.</p><p style="color:#4b578a">Didn't ask for this? Ignore this email, and don't share the code with anyone.</p></div>`,
  });
  if (env.SHOW_CODES === 'true') console.log(`[college email] Sent from ${user} to ${to}. Gmail said: ${sent.response}`);
}

async function send(body, user, db, env, mail) {
  const email = String(body.email || '').trim().toLowerCase();
  if (!COLLEGE_EMAIL.test(email)) return reply(400, 'Use your own LPU address, ending in @lpu.in.');

  const codes = () => db.from('college_email_verifications');
  const now = Date.now(), at = ms => new Date(ms).toISOString();
  const row = must(await codes().select('*').eq('user_id', user.id).maybeSingle());

  const since = row ? now - Date.parse(row.sent_at) : Infinity;
  if (since < RESEND_WAIT) return reply(429, 'We just sent you a code. Wait a minute before asking for another.', { wait: Math.ceil((RESEND_WAIT - since) / 1000) });

  const newWindow = !row || now - Date.parse(row.window_start) > DAY;
  if (!newWindow && row.sends >= MAX_SENDS) return reply(429, 'That’s all the codes for today. Try again tomorrow.');

  // Stops several accounts being used to flood one person's inbox
  const others = must(await codes().select('user_id').eq('email', email).neq('user_id', user.id).gt('sent_at', at(now - DAY)).limit(MAX_OTHERS));
  if (others.length >= MAX_OTHERS) return reply(429, 'Too many codes were sent to that address today. Try again tomorrow.');

  const today = must(await codes().select('sends').gt('window_start', at(now - DAY)).limit(1000));
  if (today.reduce((sum, r) => sum + r.sends, 0) >= MAX_PER_DAY) return full();

  const code = newCode();
  const next = {
    email, code_hash: await hash(env.SUPABASE_SERVICE_ROLE_KEY, user.id, code), expires_at: at(now + CODE_LIFE), attempts: 0,
    sent_at: at(now), window_start: newWindow ? at(now) : row.window_start, sends: newWindow ? 1 : row.sends + 1, verified_at: null,
  };
  // Claim the slot first. If two requests arrive together, only one of them sends an email.
  const claim = row
    ? await codes().update(next).eq('user_id', user.id).eq('sent_at', row.sent_at).select('user_id')
    : await codes().insert({ user_id: user.id, ...next }).select('user_id');
  if (claim.error?.code === '23505' || claim.data?.length === 0) return reply(429, 'We just sent you a code. Check your inbox.', { wait: 60 });
  must(claim);

  let how;
  try {
    how = await mail(env, email, code);
  } catch (error) {
    console.error('College email not sent:', error);
    // Let them try again straight away. If Gmail itself is full, it doesn't use up one of their codes either.
    const isFull = gmailIsFull(error);
    await codes().update({ code_hash: null, sent_at: at(now - RESEND_WAIT), ...(isFull && { sends: next.sends - 1 }) }).eq('user_id', user.id);
    if (isFull) return full();
    return reply(502, 'We couldn’t send the email. Try again in a little while.');
  }
  return reply(200, 'Code sent.', { wait: 60, ...(how === 'printed' && { printed: true }) });
}

async function verify(body, user, db, env) {
  const code = String(body.code || '').trim();
  if (!/^\d{6}$/.test(code)) return reply(400, 'Enter the 6-digit code from the email.');

  const codes = () => db.from('college_email_verifications');
  const row = must(await codes().select('*').eq('user_id', user.id).maybeSingle());
  if (!row?.code_hash || Date.parse(row.expires_at) < Date.now()) return reply(400, 'That code has run out. Ask for a new one.', { restart: true });
  if (row.attempts >= MAX_TRIES) return reply(429, 'Too many wrong tries. Ask for a new code.', { restart: true });

  // Count the try before checking it, so sending many guesses at once doesn't get around the limit
  const counted = must(await codes().update({ attempts: row.attempts + 1 }).eq('user_id', user.id).eq('attempts', row.attempts).eq('code_hash', row.code_hash).select('user_id'));
  if (!counted.length) return reply(429, 'Something else was being checked. Try that code again.');

  if (await hash(env.SUPABASE_SERVICE_ROLE_KEY, user.id, code) !== row.code_hash) {
    const left = MAX_TRIES - row.attempts - 1;
    return left ? reply(400, `That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left.`) : reply(429, 'Too many wrong tries. Ask for a new code.', { restart: true });
  }

  const done = await codes().update({ verified_at: new Date().toISOString(), code_hash: null }).eq('user_id', user.id);
  if (done.error?.code === '23505') return reply(409, 'That LPU email already verifies another account.', { restart: true });
  must(done);

  const badge = await db.from('users').update({ is_verified: true }).eq('id', user.id).select('is_verified').maybeSingle();
  if (badge.error || !badge.data?.is_verified) {
    await codes().update({ verified_at: null }).eq('user_id', user.id);
    throw badge.error || new Error('The badge was not saved. Has migration 008 been run?');
  }
  return reply(200, 'You’re verified.');
}

const ACTIONS = { send, verify };

/** Who is asking comes from their sign-in token, never from the request body */
export async function handleCollegeEmail(action, request, env, { db, mail = sendCode, on = LPU_VERIFICATION_ON } = {}) {
  try {
    if (request.method !== 'POST' || !ACTIONS[action]) return reply(405, 'Not allowed.');
    if (!on) return reply(503, 'LPU verification isn’t ready yet. We’re still working on it.');
    if (!env.SUPABASE_SERVICE_ROLE_KEY || !env.VITE_SUPABASE_URL) throw new Error('VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing');
    db ??= createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

    const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
    const user = token && (await db.auth.getUser(token)).data?.user;
    if (!user) return reply(401, 'Sign in again, then try once more.');

    const profile = must(await db.from('users').select('is_verified, is_disabled').eq('id', user.id).maybeSingle());
    if (!profile || profile.is_disabled) return reply(403, 'This account can’t be verified.');
    if (profile.is_verified) return reply(200, 'You’re already verified.', { verified: true });

    const body = await request.json().catch(() => null);
    return await ACTIONS[action](body && typeof body === 'object' ? body : {}, user, db, env, mail);
  } catch (error) {
    console.error(`College email ${action} failed:`, error);
    return reply(500, 'Something went wrong on our side. Try again in a little while.');
  }
}
