import { adminClient, caller, json, readJson, tooMany } from './http.js';
/**
 * Push notifications through FCM HTTP v1, for the live site and local development
 * 
 * Uses Web Crypto API to sign JWTs (no firebase-admin needed).
 * Compatible with Cloudflare Workers runtime.
 */


// ---------- JWT / Google Auth helpers (edge-compatible) ----------

function base64url(data) {
    if (typeof data === 'string') {
        return btoa(data).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    // ArrayBuffer
    const bytes = new Uint8Array(data);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem) {
    const b64 = pem
        .replace(/-----BEGIN .*-----/g, '')
        .replace(/-----END .*-----/g, '')
        .replace(/\s/g, '');
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
}

async function createSignedJwt(serviceAccount) {
    const now = Math.floor(Date.now() / 1000);

    const header = {
        alg: 'RS256',
        typ: 'JWT',
        kid: serviceAccount.private_key_id,
    };

    const payload = {
        iss: serviceAccount.client_email,
        sub: serviceAccount.client_email,
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
    };

    const encodedHeader = base64url(JSON.stringify(header));
    const encodedPayload = base64url(JSON.stringify(payload));
    const signingInput = `${encodedHeader}.${encodedPayload}`;

    // Import the private key using Web Crypto API
    const keyData = pemToArrayBuffer(serviceAccount.private_key);
    const cryptoKey = await crypto.subtle.importKey(
        'pkcs8',
        keyData,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['sign']
    );

    const signature = await crypto.subtle.sign(
        'RSASSA-PKCS1-v1_5',
        cryptoKey,
        new TextEncoder().encode(signingInput)
    );

    return `${signingInput}.${base64url(signature)}`;
}

async function getAccessToken(serviceAccount) {
    const jwt = await createSignedJwt(serviceAccount);

    const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
    });

    const data = await response.json();
    if (!data.access_token) {
        throw new Error('Failed to get access token: ' + JSON.stringify(data));
    }
    return data.access_token;
}

async function sendFcmMessage(projectId, accessToken, token, title, body) {
    const response = await fetch(
        `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
        {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: {
                    notification: { title, body },
                    token,
                },
            }),
        }
    );

    const result = await response.json();
    if (!response.ok) {
        throw new Error(`FCM Error: ${JSON.stringify(result)}`);
    }
    return result;
}

// ---------- The route ----------

const MAX_TITLE = 80, MAX_BODY = 300;

/**
 * Who may send what:
 * - Admins: anyone, including everyone at once ("ALL").
 * - Other signed-in users: only the admin team (for example "a new member joined").
 * - Signed out: nothing.
 */
export async function handleSendPush(request, env, { db = adminClient(env), fcm = sendFcmMessage, token = getAccessToken } = {}) {
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });
  const me = await caller(request, env, db);
  if (!me) return json(401, { error: 'Sign in to send notifications.' });
  if (tooMany(`push:${me.id}`, me.role === 'admin' ? 30 : 5, 60_000)) return json(429, { error: 'Too many notifications. Wait a minute.' });

  const { body, tooBig } = await readJson(request, 4_000);
  if (tooBig) return json(413, { error: 'That request is too large.' });
  const userId = String(body.userId || '');
  const title = String(body.title || '').trim().slice(0, MAX_TITLE);
  const text = String(body.body || '').trim().slice(0, MAX_BODY);
  if (!userId || !title || !text) return json(400, { error: 'Missing required fields' });

  const isAdmin = me.role === 'admin';
  if (userId === 'ALL' && !isAdmin) return json(403, { error: 'Only admins can notify everyone.' });
  if (userId !== 'ALL' && !isAdmin) {
    const { data: target } = await db.from('users').select('role').eq('id', userId).maybeSingle();
    if (target?.role !== 'admin') return json(403, { error: 'You can only notify the Food-Hunt team.' });
  }

  try {
    const key = env.FIREBASE_SERVICE_ACCOUNT_KEY;
    if (!key) return json(500, { error: 'FIREBASE_SERVICE_ACCOUNT_KEY is missing' });
    const serviceAccount = JSON.parse(key);
    const accessToken = await token(serviceAccount);
    const projectId = serviceAccount.project_id;

    if (userId === 'ALL') {
      const { data: users, error } = await db.from('users').select('fcm_token').not('fcm_token', 'is', null);
      if (error) throw error;
      const tokens = users.map(u => u.fcm_token).filter(t => t && t.length > 10);
      if (!tokens.length) return json(200, { message: 'No registered devices found.' });
      let successCount = 0, failureCount = 0;
      for (const t of tokens) {
        try { await fcm(projectId, accessToken, t, title, text); successCount++; } catch { failureCount++; }
      }
      return json(200, { success: true, successCount, failureCount });
    }

    const { data: user, error } = await db.from('users').select('fcm_token').eq('id', userId).single();
    if (error || !user?.fcm_token) return json(200, { message: 'User skipped (no token)' });
    const result = await fcm(projectId, accessToken, user.fcm_token, title, text);
    return json(200, { success: true, messageId: result.name });
  } catch (error) {
    console.error('Push Error:', error);
    return json(500, { error: 'Could not send the notification.' });
  }
}
