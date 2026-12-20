// Small helpers shared by the server routes (Cloudflare functions and the local dev server).
import { createClient } from '@supabase/supabase-js';

export const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** Reads a JSON body, refusing anything larger than `maxBytes` */
export async function readJson(request, maxBytes) {
  const text = await request.text();
  if (text.length > maxBytes) return { tooBig: true };
  try {
    const body = JSON.parse(text || '{}');
    return { body: body && typeof body === 'object' ? body : {} };
  } catch {
    return { body: {} };
  }
}

export const adminClient = env =>
  createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

/**
 * Who is calling, from their sign-in token: `{ id, role }`, or null when signed out,
 * unknown or disabled. Never trust a user id sent in the request body.
 */
export async function caller(request, env, db = adminClient(env)) {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return null;
  const { data: profile } = await db.from('users').select('role, is_disabled').eq('id', data.user.id).maybeSingle();
  if (!profile || profile.is_disabled) return null;
  return { id: data.user.id, role: profile.role };
}

/**
 * A first line of defence against floods. Counts live in this server instance only,
 * so the real limit should be a Cloudflare rate-limiting rule on /api/*.
 */
const hits = new Map();
export function tooMany(key, max, windowMs, now = Date.now()) {
  const recent = (hits.get(key) || []).filter(t => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}

export const visitor = request => request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'local';
