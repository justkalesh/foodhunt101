
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';
import Gate from '../components/Gate';
import { Choice, Field } from '../components/ui/Field';

const Register: React.FC = () => {
  usePageMeta({
    title: 'Create Account — Food-Hunt',
    description: 'Join Food-Hunt to discover campus food vendors, split meals with friends, and save money at LPU. Sign up for free today.',
    canonicalPath: '/register',
  });
  const navigate = useNavigate();
  const { signup, signInWithGoogle } = useAuth();

  const [formData, setFormData] = useState({
    email: '',
    name: '',
    semester: '',
    password: '',
    confirm_password: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Frontend Validation
    // Email validation is handled by input type="email" basic check, can add regex if strictly needed but firebase handles it too.
    if (formData.password !== formData.confirm_password) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const res = await signup(formData);
    setLoading(false);

    if (res.success) {
      navigate('/');
    } else {
      // Check if email already exists - silently redirect to login with email pre-filled
      if (res.message && res.message.toLowerCase().includes('already registered')) {
        navigate('/login', { state: { email: formData.email } });
      } else {
        setError(res.message);
      }
    }
  };

  const google = async () => {
    setError('');
    const res = await signInWithGoogle();
    // On success the browser goes to Google. New people then land on /complete-profile.
    if (!res.success) setError(res.message);
  };

  return (
    <Gate line="Eat more. Pay less." text="One account for every stall, split and chat on campus.">
      <form onSubmit={handleSubmit}>
        <h1 className="mid">Create your account</h1>
        {error && <p className="error" role="alert">{error}</p>}
        <Field label="Full name" name="name" required maxLength={100} autoComplete="name" value={formData.name} onChange={handleChange} />
        <div className="two">
          <Field label="Email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" value={formData.email} onChange={handleChange} />
          <Choice label="Semester" name="semester" required options={[['', 'Choose'], 1, 2, 3, 4, 5, 6, 7, 8]} value={formData.semester} onChange={handleChange} />
        </div>
        <div className="two">
          <Field label="Password" name="password" type="password" required minLength={6} autoComplete="new-password" value={formData.password} onChange={handleChange} />
          <Field label="Repeat password" name="confirm_password" type="password" required autoComplete="new-password" value={formData.confirm_password} onChange={handleChange} />
        </div>
        <label className="check"><input type="checkbox" required /><span>I agree to the <Link to="/terms">terms of service</Link></span></label>
        <button className="btn wide" disabled={loading}>{loading ? 'Creating your account…' : 'Create account'}</button>
        <button type="button" className="btn line wide" onClick={google}>Sign up with Google</button>
        <p className="or">Already have one? <Link to="/login">Sign in</Link></p>
      </form>
    </Gate>
  );
};

export default Register;
