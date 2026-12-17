
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabase';
import Gate from '../components/Gate';
import { Field } from '../components/ui/Field';
import { usePageMeta } from '../hooks/usePageMeta';

const ResetPassword: React.FC = () => {
  usePageMeta({
    title: 'Reset Password — Food-Hunt',
    description: 'Reset your Food-Hunt account password.',
    canonicalPath: '/reset-password',
    noIndex: true,
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setError(error.message);
      } else {
        setSuccess(true);
        setTimeout(() => navigate('/'), 3000);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Gate line="Happens to everyone." text="Pick a new password and you’re back in.">
      {success ? (
        <div className="modalish" role="status">
          <h1 className="mid">Password changed</h1>
          <p>Taking you to the home page…</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <h1 className="mid">Set a new password</h1>
          {error && <p className="error" role="alert">{error}</p>}
          <Field label="New password, at least 6 characters" type="password" required minLength={6} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
          <Field label="Repeat it" type="password" required minLength={6} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
          <button className="btn wide" disabled={loading}>{loading ? 'Saving…' : 'Save new password'}</button>
        </form>
      )}
    </Gate>
  );
};

export default ResetPassword;
