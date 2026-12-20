import { supabase } from './supabase';

/** POST to one of our /api routes as the signed-in user, so the server knows who is asking */
export async function postApi(path: string, body: unknown): Promise<Response> {
  const { data: { session } } = await supabase.auth.getSession();
  return fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(session && { Authorization: `Bearer ${session.access_token}` }) },
    body: JSON.stringify(body),
  });
}
