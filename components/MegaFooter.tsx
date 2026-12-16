import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/mockDatabase';
import { useVendors } from '../hooks/useVendors';
import { place } from '../utils/format';
import { useTheme } from '../contexts/ThemeContext';

const Out: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

/** Opens a chat with the Food-Hunt team account */
export const useHelpChat = () => {
  const navigate = useNavigate();
  return async () => {
    const res = await api.users.search('170467');
    if (res.success && res.data) {
      navigate(`/inbox?userId=${res.data.id}&userName=${encodeURIComponent(res.data.name || 'Food-Hunt Team')}`);
    } else {
      navigate('/inbox?userId=foodhunt101lpu@gmail.com&userName=Food-Hunt%20Team');
    }
  };
};

const MegaFooter: React.FC = () => {
  const { data: vendors = [] } = useVendors();
  const help = useHelpChat();
  const { theme, setTheme } = useTheme();

  const counts = new Map<string, number>();
  for (const v of vendors) {
    const name = place(v.location);
    if (v.is_active !== false && name) counts.set(name, (counts.get(name) || 0) + 1);
  }
  const places = Array.from(counts).sort((a, b) => b[1] - a[1]);

  return (
    <footer className="pad">
      <div className="fcols">
        <div>
          <p className="brand">Food-Hunt</p>
          <p>Find food. Find friends.</p>
          <ul className="social">
            <li><Out href="https://www.instagram.com/foodhunt.app/">Instagram</Out></li>
            <li><Out href="https://github.com/justkalesh">GitHub</Out></li>
            <li><Out href="https://www.linkedin.com/in/justkalesh/">LinkedIn</Out></li>
          </ul>
        </div>
        <nav aria-label="Product">
          <h2>Product</h2>
          <ul>
            <li><Link to="/features">Features</Link></li>
            <li><Link to="/vendors">Vendors</Link></li>
            <li><Link to="/splits">Meal splits</Link></li>
            <li><Link to="/vendors?hiddenGems=true">Hidden gems</Link></li>
          </ul>
        </nav>
        <nav aria-label="Support and info">
          <h2>Support and info</h2>
          <ul>
            <li><a href="/help" onClick={e => { e.preventDefault(); help(); }}>Help center</a></li>
            <li><Link to="/faq">FAQs</Link></li>
            <li><Link to="/about">About us</Link></li>
            <li><Link to="/privacy">Privacy policy</Link></li>
            <li><Link to="/terms">Terms of service</Link></li>
          </ul>
        </nav>
        {places.length > 0 && (
          <nav aria-label="Campus locations" className="fplaces">
            <h2>Campus locations at LPU</h2>
            <ul>
              {places.map(([name, n]) => (
                <li key={name}><Link to={`/vendors?location=${encodeURIComponent(name)}`}>{name}</Link> <span>{n}<span className="vh"> stalls</span></span></li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      <div className="fend">
        <p>© 2026 Food-Hunt. Built for LPU, near Phagwara and Jalandhar.</p>
        <p>Theme: {([['light', 'Light'], ['dark', 'Dark'], ['system', 'Auto']] as const).map(([value, name]) => (
          <button key={value} className="plain" aria-pressed={theme === value} onClick={() => setTheme(value)}>{name}</button>
        ))}</p>
        <p>Made by <Out href="https://buildingitlive.com">Building It Live</Out></p>
      </div>
    </footer>
  );
};

export default MegaFooter;
