import nodemailer from 'nodemailer';

// Sends from our own Gmail account, signed in with an app password
export async function sendCode(env, to, code) {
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
