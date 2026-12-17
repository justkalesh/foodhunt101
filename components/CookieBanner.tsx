import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const KEY = 'foodhunt_cookie_consent';
const agreed = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };

const CookieBanner: React.FC = () => {
  const [open, setOpen] = useState(() => !agreed());
  if (!open) return null;

  const accept = () => {
    try { localStorage.setItem(KEY, 'true'); } catch { /* private window */ }
    setOpen(false);
  };
  return (
    <div className="cookie" role="region" aria-label="Cookies">
      <p>We use cookies to keep you signed in and connect you with friends. Using Food-Hunt means you agree to our <Link to="/privacy">privacy policy</Link> and <Link to="/terms">terms</Link>.</p>
      <button className="btn" onClick={accept}>I agree</button>
    </div>
  );
};

export default CookieBanner;
