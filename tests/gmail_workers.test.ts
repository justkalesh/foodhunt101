import { describe, expect, it, vi } from 'vitest';

const sent: string[] = [];
let script: string[][] = [];

vi.mock('cloudflare:sockets', () => ({
  connect: () => {
    sent.length = 0;
    const queue = [...script];
    let closed = false;
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const readable = new ReadableStream({
      pull(controller) {
        const next = queue.shift();
        if (!next) { controller.close(); return; }
        for (const chunk of next) controller.enqueue(encoder.encode(chunk));
      },
    });
    const writable = new WritableStream({
      write(chunk) { sent.push(decoder.decode(chunk)); },
    });
    return { readable, writable, close: async () => { closed = true; }, get closed() { return closed; } };
  },
}));

const { sendCode } = await import('../server/gmailWorkers.js');

describe('gmailWorkers SMTP sender', () => {
  it('completes SMTP handshake with multi-line/chunked replies and sends valid AUTH PLAIN + body', async () => {
    script = [
      ['220 smtp.gmail.com ESMTP ready\r\n'],
      ['250-smtp.gmail.com at your service\r\n', '250-SIZE 35882577\r\n'],
      ['250 SMTPUTF8\r\n'],
      ['235 2.7.0 Accepted\r\n'],
      ['250 2.1.0 OK\r\n'],
      ['250 2.1.5 OK\r\n'],
      ['354 Go ahead\r\n'],
      ['250 2.0.0 OK queued\r\n'],
      ['221 bye\r\n'],
    ];

    await sendCode(
      { GMAIL_USER: 'sender@gmail.com', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' },
      'student@lpu.in',
      '123456'
    );

    expect(sent[0]).toBe('EHLO food-hunt.app\r\n');
    expect(sent[1]).toBe(`AUTH PLAIN ${btoa('\0sender@gmail.com\0abcdefghijklmnop')}\r\n`);
    expect(sent[2]).toBe('MAIL FROM:<sender@gmail.com>\r\n');
    expect(sent[3]).toBe('RCPT TO:<student@lpu.in>\r\n');
    expect(sent[4]).toBe('DATA\r\n');
    expect(sent[5]).toContain('To: <student@lpu.in>\r\n');
    expect(sent[5]).toContain('Subject: 123456 is your Food-Hunt code\r\n');
    expect(sent[5]).toContain('123456');
    expect(sent[5].endsWith('\r\n.\r\n')).toBe(true);
    expect(sent[6]).toBe('QUIT\r\n');
  });

  it('propagates SMTP response text so daily quota errors are recognized', async () => {
    script = [
      ['220 smtp.gmail.com ESMTP ready\r\n'],
      ['250 OK\r\n'],
      ['235 OK\r\n'],
      ['250 OK\r\n'],
      ['250 OK\r\n'],
      ['354 Go ahead\r\n'],
      ['550-5.4.5 Daily user sending limit exceeded.\r\n550 5.4.5 Learn more\r\n'],
    ];

    await expect(
      sendCode({ GMAIL_USER: 's@gmail.com', GMAIL_APP_PASSWORD: 'pw' }, 'a@lpu.in', '654321')
    ).rejects.toMatchObject({
      response: expect.stringContaining('5.4.5'),
    });
  });

  it('fails fast when credentials are missing', async () => {
    await expect(sendCode({}, 'a@lpu.in', '111111')).rejects.toThrow('missing');
  });

  it('strips accidental surrounding quotes from credentials copied from .env', async () => {
    script = [
      ['220 smtp.gmail.com ESMTP ready\r\n'],
      ['250 OK\r\n'],
      ['235 2.7.0 Accepted\r\n'],
      ['250 2.1.0 OK\r\n'],
      ['250 2.1.5 OK\r\n'],
      ['354 Go ahead\r\n'],
      ['250 2.0.0 OK queued\r\n'],
      ['221 bye\r\n'],
    ];

    await sendCode(
      { GMAIL_USER: '"sender@gmail.com"', GMAIL_APP_PASSWORD: '"abcd efgh ijkl mnop"' },
      'student@lpu.in',
      '123456'
    );

    expect(sent[1]).toBe(`AUTH PLAIN ${btoa('\0sender@gmail.com\0abcdefghijklmnop')}\r\n`);
  });
});
