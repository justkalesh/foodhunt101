import { connect } from 'cloudflare:sockets';

const SMTP_HOST = 'smtp.gmail.com';
const SMTP_PORT = 465;
const HELO_HOST = 'food-hunt.app';
const TIMEOUT_MS = 15_000;
const BOUNDARY = 'fh_verify_boundary_1';

const cleanHeader = (value) => String(value || '').replace(/[\r\n]/g, '').trim();
const unquote = (value) => cleanHeader(value).replace(/^(['"])(.*)\1$/, '$2');
const dotStuff = (text) => text.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function smtpError(message, response) {
  const err = new Error(message);
  if (response) err.response = response;
  return err;
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`SMTP timeout during ${label}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function buildMessage(from, to, code) {
  const safeFrom = cleanHeader(from);
  const safeTo = cleanHeader(to);
  const safeCode = cleanHeader(code);
  const id = `<${crypto.randomUUID()}@${HELO_HOST}>`;
  const textBody =
    `Your Food-Hunt code is ${safeCode}\r\n\r\n` +
    `Enter it in the app to verify that you study at LPU. It works for 10 minutes.\r\n\r\n` +
    `Didn't ask for this? Ignore this email, and don't share the code with anyone.`;
  const htmlBody =
    `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#16245c;max-width:440px">` +
    `<p>Enter this code in Food-Hunt to verify that you study at LPU:</p>` +
    `<p style="font-size:34px;font-weight:bold;letter-spacing:6px;margin:20px 0">${safeCode}</p>` +
    `<p>It works for 10 minutes.</p>` +
    `<p style="color:#4b578a">Didn't ask for this? Ignore this email, and don't share the code with anyone.</p>` +
    `</div>`;

  const raw =
    `From: "Food-Hunt" <${safeFrom}>\r\n` +
    `To: <${safeTo}>\r\n` +
    `Subject: ${safeCode} is your Food-Hunt code\r\n` +
    `Date: ${new Date().toUTCString()}\r\n` +
    `Message-ID: ${id}\r\n` +
    `MIME-Version: 1.0\r\n` +
    `Content-Type: multipart/alternative; boundary="${BOUNDARY}"\r\n` +
    `\r\n` +
    `--${BOUNDARY}\r\n` +
    `Content-Type: text/plain; charset="utf-8"\r\n` +
    `Content-Transfer-Encoding: 8bit\r\n` +
    `\r\n` +
    `${textBody}\r\n` +
    `--${BOUNDARY}\r\n` +
    `Content-Type: text/html; charset="utf-8"\r\n` +
    `Content-Transfer-Encoding: 8bit\r\n` +
    `\r\n` +
    `${htmlBody}\r\n` +
    `--${BOUNDARY}--\r\n`;

  return dotStuff(raw) + '.\r\n';
}

/**
 * Sends a verification code through Gmail SMTP over implicit TLS using Cloudflare Workers sockets.
 * Avoids Node's `nodemailer` / `node:net` stack so it runs natively on Cloudflare Pages Functions.
 */
export async function sendCode(env, to, code) {
  const user = unquote(env.GMAIL_USER);
  const pass = unquote(env.GMAIL_APP_PASSWORD).replace(/\s/g, '');
  const recipient = cleanHeader(to);
  if (!user || !pass) throw new Error('GMAIL_USER or GMAIL_APP_PASSWORD is missing');
  if (/[<>]/.test(user) || /[<>]/.test(recipient)) throw new Error('Invalid email address');

  const socket = connect({ hostname: SMTP_HOST, port: SMTP_PORT }, { secureTransport: 'on', allowHalfOpen: false });
  const reader = socket.readable.getReader();
  const writer = socket.writable.getWriter();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let buffer = '';

  async function readReply(step) {
    while (true) {
      const normalized = buffer.replace(/\r\n/g, '\n');
      const lines = normalized.split('\n');
      const complete = lines.slice(0, -1).filter(Boolean);
      const last = complete[complete.length - 1];
      if (last && /^\d{3}(?: |$)/.test(last)) {
        const text = complete.join('\n');
        buffer = lines[lines.length - 1];
        return { code: last.slice(0, 3), text };
      }
      const { value, done } = await withTimeout(reader.read(), TIMEOUT_MS, step);
      if (done) throw new Error(`SMTP connection closed during ${step}`);
      buffer += decoder.decode(value, { stream: true });
    }
  }

  async function expectReply(step, okCode, command) {
    if (command !== undefined) {
      await withTimeout(writer.write(encoder.encode(command + '\r\n')), TIMEOUT_MS, step);
    }
    const reply = await readReply(step);
    if (reply.code !== okCode) {
      throw smtpError(`SMTP ${step} failed with ${reply.code}: ${reply.text}`, reply.text);
    }
    return reply;
  }

  try {
    await expectReply('greeting', '220');
    await expectReply('EHLO', '250', `EHLO ${HELO_HOST}`);
    await expectReply('AUTH PLAIN', '235', `AUTH PLAIN ${toBase64(`\0${user}\0${pass}`)}`);
    await expectReply('MAIL FROM', '250', `MAIL FROM:<${user}>`);
    await expectReply('RCPT TO', '250', `RCPT TO:<${recipient}>`);
    await expectReply('DATA', '354', 'DATA');
    await expectReply('message body', '250', buildMessage(user, recipient, code).slice(0, -2));
    try {
      await withTimeout(writer.write(encoder.encode('QUIT\r\n')), 5_000, 'QUIT');
    } catch {
      // Message was already accepted with 250; ignore disconnect errors on QUIT
    }
  } finally {
    try { reader.releaseLock(); } catch {}
    try { writer.releaseLock(); } catch {}
    try { await socket.close(); } catch {}
  }
}
