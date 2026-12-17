
import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { UserRole } from '../types';
import { usePageMeta } from '../hooks/usePageMeta';
import Gate from '../components/Gate';
import { Field } from '../components/ui/Field';
import { notify } from '../utils/notify';

interface Props {
  /** Shown in place of a page that needs an account. That page appears by itself after signing in. */
  stay?: boolean;
  text?: string;
}

const Login: React.FC<Props> = ({ stay, text = 'Sign in to join splits, message people and review what you ate.' }) => {
  usePageMeta({
    title: 'Sign In — Food-Hunt',
    description: 'Sign in to your Food-Hunt account to discover campus food vendors, join meal splits, and connect with fellow students.',
    canonicalPath: '/login',
  });
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');
  const { login, signInWithGoogle, resetPassword, logout, isLoading } = useAuth();
  const navigate = useNavigate();

  // Pre-fill email if coming from Register page
  useEffect(() => {
    const state = location.state as { email?: string } | null;
    if (state?.email) {
      setEmail(state.email);
    }
  }, [location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const res = await login(email, pass);
    if (res.success && res.user) {
      if (res.user.is_disabled) {
        setError("Your account has been disabled/banned. Please contact admin at foodhunt101lpu@gmail.com for appeal.");
        await logout();
        return;
      }

      if (stay) return;
      if (res.user.role === UserRole.ADMIN) {
        navigate('/admin');
      } else {
        navigate('/');
      }
    } else {
      setError(res.message);
    }
  };

  const forgot = async () => {
    if (!email) {
      setError('Type your email above first, then choose “Forgot your password?”');
      return;
    }
    setError('');
    const res = await resetPassword(email);
    if (res.success) notify.ok(res.message); else setError(res.message);
  };

  const google = async () => {
    const res = await signInWithGoogle();
    if (!res.success) setError(res.message);
    // On success the browser is already on its way to Google
  };

  return (
    <Gate line="Your table’s waiting." text={text}>
      <form onSubmit={handleSubmit}>
        <h1 className="mid">Sign in</h1>
        {error && <p className="error" role="alert">{error}</p>}
        <Field label="Email" type="email" required autoComplete="username" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} />
        <Field label="Password" type="password" required autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} />
        <button type="button" className="plain" style={{ justifySelf: 'start' }} onClick={forgot}>Forgot your password?</button>
        <button className="btn wide" disabled={isLoading}>{isLoading ? 'Signing in…' : 'Sign in'}</button>
        <button type="button" className="btn line wide" onClick={google}>Sign in with Google</button>
        <p className="or">New here? <Link to="/register">Create an account</Link></p>
      </form>
    </Gate>
  );
};

export default Login;
