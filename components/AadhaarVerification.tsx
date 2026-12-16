import React, { useState, useRef, useEffect, useCallback } from 'react';
import Modal from './ui/Modal';
import { Field } from './ui/Field';
import { useAuth } from '../contexts/AuthContext';

// ============================================================
// AADHAAR VERIFICATION COMPONENT
// 3-step wizard: Aadhaar Input → OTP Verification → Success
// ============================================================

type VerificationStep = 'aadhaar' | 'otp' | 'success';

interface AadhaarVerificationProps {
  /** If true, renders as an inline card. If false/undefined, renders as a modal overlay. */
  inline?: boolean;
  /** Called when verification is complete */
  onVerified?: (kycData: any) => void;
  /** Called when the modal/card is closed */
  onClose?: () => void;
  /** Called when the user skips verification */
  onSkip?: () => void;
}

// Format Aadhaar as XXXX XXXX XXXX
function formatAadhaar(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 12);
  const parts = [];
  for (let i = 0; i < digits.length; i += 4) {
    parts.push(digits.slice(i, i + 4));
  }
  return parts.join(' ');
}

// Mask Aadhaar for display: •••• •••• 1234
function maskAadhaar(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 4) return value;
  return `•••• •••• ${digits.slice(-4)}`;
}

const AadhaarVerification: React.FC<AadhaarVerificationProps> = ({
  inline = false,
  onVerified,
  onClose,
  onSkip,
}) => {
  const { user, updateUser } = useAuth();

  // Step state
  const [step, setStep] = useState<VerificationStep>('aadhaar');

  // Aadhaar step
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [consent, setConsent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);

  // OTP step
  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const [referenceId, setReferenceId] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Success step
  const [kycData, setKycData] = useState<any>(null);

  // Error
  const [error, setError] = useState('');

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Auto-focus first OTP box when entering OTP step
  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    }
  }, [step]);

  // Aadhaar validation
  const rawAadhaar = aadhaarInput.replace(/\D/g, '');
  const isAadhaarValid = rawAadhaar.length === 12;

  // ---- HANDLERS ----

  const handleAadhaarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatAadhaar(e.target.value);
    setAadhaarInput(formatted);
    setError('');
  };

  const handleSendOtp = async () => {
    if (!isAadhaarValid || !consent) return;
    setSendingOtp(true);
    setError('');

    try {
      const res = await fetch('/api/aadhaar/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aadhaar_number: rawAadhaar }),
      });
      const data = await res.json();

      if (data.success) {
        setReferenceId(data.reference_id);
        setStep('otp');
        setResendCooldown(30);
      } else {
        setError(data.message || 'Failed to send OTP.');
      }
    } catch (err) {
      setError('Network error. Please check your connection.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    setError('');

    // Auto-focus next
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = useCallback((e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasteData.length === 6) {
      setOtp(pasteData.split(''));
      otpRefs.current[5]?.focus();
    }
  }, []);

  const handleVerifyOtp = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6 || !user) return;
    setVerifying(true);
    setError('');

    try {
      const res = await fetch('/api/aadhaar/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference_id: referenceId,
          otp: otpString,
          user_id: user.id,
        }),
      });
      const data = await res.json();

      if (data.success) {
        setKycData(data.data);
        setStep('success');
        // Update local user state
        updateUser({ ...user, is_verified: true, aadhaar_verified_at: new Date().toISOString() });
        onVerified?.(data.data);
      } else {
        setError(data.message || 'Verification failed.');

        // If max attempts or session expired, go back to aadhaar step
        if (data.error === 'MAX_ATTEMPTS' || data.error === 'SESSION_EXPIRED' || data.error === 'INVALID_REFERENCE') {
          setTimeout(() => {
            setStep('aadhaar');
            setOtp(['', '', '', '', '', '']);
            setReferenceId('');
          }, 2000);
        }
      }
    } catch (err) {
      setError('Network error. Please check your connection.');
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setOtp(['', '', '', '', '', '']);
    setError('');
    await handleSendOtp();
  };

  // ---- RENDER ----

  const titles: Record<VerificationStep, string> = { aadhaar: 'Verify it’s you', otp: 'Enter the code', success: 'You’re verified' };

  const body = (
    <>
      {error && <p className="error" role="alert">{error}</p>}

      {step === 'aadhaar' && (
        <form onSubmit={e => { e.preventDefault(); handleSendOtp(); }}>
          <p>A quick Aadhaar check that keeps splits safe.</p>
          <Field label="Aadhaar number" inputMode="numeric" autoComplete="off" placeholder="XXXX XXXX XXXX" maxLength={14} value={aadhaarInput} onChange={handleAadhaarChange} />
          <p className="soft">For testing, use <code>999999990019</code></p>
          <label className="check" style={{ alignItems: 'flex-start' }}>
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
            <span>I agree to verify my identity with an Aadhaar OTP, to keep accounts safe. My Aadhaar number will not be stored.</span>
          </label>
          <button className="btn wide" disabled={!isAadhaarValid || !consent || sendingOtp}>{sendingOtp ? 'Sending…' : 'Send the code'}</button>
          {onSkip && <button type="button" className="plain" onClick={onSkip}>Skip for now</button>}
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={e => { e.preventDefault(); handleVerifyOtp(); }}>
          <p>We sent it to the mobile number linked to {maskAadhaar(rawAadhaar)}.</p>
          <div className="otp" role="group" aria-label="6-digit code" onPaste={handleOtpPaste}>
            {otp.map((digit, idx) => (
              <input
                key={idx} ref={el => { otpRefs.current[idx] = el; }} type="text" inputMode="numeric" maxLength={1} value={digit} aria-label={`Digit ${idx + 1}`}
                autoComplete={idx === 0 ? 'one-time-code' : 'off'} onChange={e => handleOtpChange(idx, e.target.value)} onKeyDown={e => handleOtpKeyDown(idx, e)}
              />
            ))}
          </div>
          <p className="soft">Test code: <code>123456</code></p>
          <button className="btn wide" disabled={otp.join('').length !== 6 || verifying}>{verifying ? 'Checking…' : 'Verify'}</button>
          <div className="row">
            <button type="button" className="plain" onClick={() => { setStep('aadhaar'); setOtp(['', '', '', '', '', '']); setError(''); }}>Change number</button>
            <button type="button" className="plain" onClick={handleResendOtp} disabled={resendCooldown > 0 || sendingOtp}>{resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Send a new code'}</button>
          </div>
        </form>
      )}

      {step === 'success' && (
        <>
          <p>The badge is on your profile now.</p>
          {kycData && (
            <dl className="facts" style={{ padding: 0 }}>
              <div><dt>Name</dt><dd>{kycData.name}</dd></div>
              <div><dt>Aadhaar</dt><dd className="num">{kycData.maskedAadhaar}</dd></div>
            </dl>
          )}
          <button className="btn wide" onClick={() => onClose?.()}>Done</button>
        </>
      )}
    </>
  );

  if (inline) return <><h1 className="mid">{titles[step]}</h1>{body}</>;
  return <Modal title={titles[step]} onClose={() => onClose?.()}>{body}</Modal>;
};

// ============================================================
// VERIFIED BADGE COMPONENT
// Reusable inline badge for displaying next to user names
// ============================================================
export const VerifiedBadge: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Verified" style={{ display: 'inline-block', verticalAlign: '-0.1em' }}>
    <path fill="#ffcf33" stroke="#16245c" strokeWidth="1.5" d="M12 1.500l2.800 2.100 3.500-.200 1 3.400 2.900 1.900L21 12l1.200 3.300-2.900 1.900-1 3.400-3.500-.200L12 22.500l-2.800-2.100-3.500.200-1-3.400-2.900-1.900L3 12 1.800 8.700l2.900-1.900 1-3.400 3.500.200z" />
    <path fill="none" stroke="#16245c" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" d="M7.800 12.300l2.900 2.900 5.600-6" />
  </svg>
);

export default AadhaarVerification;
