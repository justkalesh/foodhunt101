import React, { useEffect, useRef, useState } from 'react';
import Modal from './ui/Modal';
import { Field } from './ui/Field';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../services/supabase';

interface Props {
  /** Shown as part of a page instead of in a dialog */
  inline?: boolean;
  onVerified?: () => void;
  onClose?: () => void;
  onSkip?: () => void;
}

interface Answer { success: boolean; message: string; wait?: number; restart?: boolean; full?: boolean; printed?: boolean; verified?: boolean }

const ask = async (action: 'send' | 'verify', body: object): Promise<Answer> => {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(`/api/college-email/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch {
    return { success: false, message: 'We couldn’t reach the server. Check your connection and try again.' };
  }
};

const TITLES = { email: 'Verify you study at LPU', code: 'Check your LPU inbox', done: 'You’re verified', full: 'Too many requests' };

/** Student check: a code goes to their @lpu.in address, and typing it in earns the badge */
const CollegeEmailVerification: React.FC<Props> = ({ inline, onVerified, onClose, onSkip }) => {
  const { user, updateUser } = useAuth();
  const [step, setStep] = useState<keyof typeof TITLES>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(0);
  const [printed, setPrinted] = useState(false); // only on a developer's computer, before Gmail is set up
  const codeBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  useEffect(() => { if (step === 'code') codeBox.current?.querySelector('input')?.focus(); }, [step]);

  // Typing only the first part of the address is enough
  const typed = email.trim().toLowerCase();
  const address = typed && !typed.includes('@') ? `${typed}@lpu.in` : typed;

  const finish = () => {
    if (user) updateUser({ ...user, is_verified: true });
    setStep('done');
    onVerified?.();
  };

  const send = async () => {
    setBusy(true);
    setError('');
    const res = await ask('send', { email: address });
    setBusy(false);
    if (res.verified) return finish();
    if (res.full) return setStep('full');
    if (res.wait) setWait(res.wait);
    if (!res.success) return setError(res.message);
    setCode('');
    setPrinted(!!res.printed);
    setStep('code');
  };

  const check = async () => {
    setBusy(true);
    setError('');
    const res = await ask('verify', { code });
    setBusy(false);
    if (res.success) return finish();
    setError(res.message);
    setCode('');
    if (res.restart) setStep('email');
  };

  const body = (
    <>
      {error && <p className="error" role="alert">{error}</p>}

      {step === 'email' && (
        <form onSubmit={e => { e.preventDefault(); send(); }}>
          <p>We’ll send a code to your LPU email. Enter it here and you get the verified badge.</p>
          <Field label="LPU email" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" required maxLength={80} placeholder="you@lpu.in" value={email} onChange={e => setEmail(e.target.value)} />
          <p className="soft">Only used to check you’re a student. Other students never see it, and you keep signing in the same way.</p>
          <button className="btn wide" disabled={!address || busy || wait > 0}>{busy ? 'Sending…' : wait > 0 ? `Send again in ${wait}s` : 'Send the code'}</button>
          {onSkip && <button type="button" className="plain" onClick={onSkip}>Skip for now</button>}
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={e => { e.preventDefault(); check(); }}>
          {printed ? <p className="error">No email was sent, because Gmail isn’t set up on this computer. Add GMAIL_USER and GMAIL_APP_PASSWORD to the .env file. The code is in the dev server’s terminal.</p> : <p>We sent a 6-digit code to <b style={{ overflowWrap: 'anywhere' }}>{address}</b>. It works for 10 minutes. If you can’t find it, check your Junk or Quarantined emails.</p>}
          <div className="codebox" ref={codeBox}>
            <Field label="Code" inputMode="numeric" autoComplete="one-time-code" required placeholder="000000" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </div>
          <button className="btn wide" disabled={code.length !== 6 || busy}>{busy ? 'Checking…' : 'Verify'}</button>
          <div className="row">
            <button type="button" className="plain" onClick={() => { setStep('email'); setError(''); }}>Change email</button>
            <button type="button" className="plain" onClick={send} disabled={wait > 0 || busy}>{wait > 0 ? `Send again in ${wait}s` : 'Send a new code'}</button>
          </div>
        </form>
      )}

      {step === 'full' && (
        <>
          <p role="alert">We’ve had too many verification requests today. Please try again in 24 hours.</p>
          <p className="soft">You can use everything else in the meantime.</p>
          <button className="btn wide" onClick={() => (onSkip || onClose)?.()}>OK</button>
        </>
      )}

      {step === 'done' && (
        <>
          <p>The badge is next to your name now, so people know you’re a real LPU student.</p>
          <button className="btn wide" onClick={() => onClose?.()}>Done</button>
        </>
      )}
    </>
  );

  if (inline) return <><h1 className="mid">{TITLES[step]}</h1>{body}</>;
  return <Modal title={TITLES[step]} onClose={() => onClose?.()} locked={busy}>{body}</Modal>;
};

export default CollegeEmailVerification;
