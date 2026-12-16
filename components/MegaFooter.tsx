import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Github, Instagram, Linkedin } from 'lucide-react';
import { api } from '../services/mockDatabase';
import { useVendors } from '../hooks/useVendors';
import { place } from '../utils/format';

const Out: React.FC<{ href: string; children: React.ReactNode; className?: string }> = ({ href, children, className }) => (
  <a href={href} className={className} target="_blank" rel="noopener noreferrer">{children}</a>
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

const Social: React.FC = () => (
  <ul className="social">
    <li><Out href="https://www.instagram.com/foodhunt.app/"><Instagram aria-hidden="true" /><span className="vh">Instagram</span></Out></li>
    <li><Out href="https://github.com/justkalesh"><Github aria-hidden="true" /><span className="vh">GitHub</span></Out></li>
    <li><Out href="https://www.linkedin.com/in/justkalesh/"><Linkedin aria-hidden="true" /><span className="vh">LinkedIn</span></Out></li>
  </ul>
);

/** The studio credit: quiet "Made by", strong name. It sits in the middle so FoodieBot never covers it. */
const Credit: React.FC = () => (
  <p className="credit">Made by <Out href="https://buildingitlive.com">Building It Live</Out></p>
);

/** Short footer for every page except Home */
export const MiniFooter: React.FC = () => (
  <footer className="pad slim">
    <div className="slimrow">
      <Link className="brand" to="/">Food-Hunt</Link>
      <nav aria-label="More pages">
        <ul>
          <li><Link to="/about">About</Link></li>
          <li><Link to="/help">Help</Link></li>
          <li><Link to="/privacy">Privacy</Link></li>
          <li><Link to="/terms">Terms</Link></li>
        </ul>
      </nav>
      <Social />
    </div>
    <div className="fend"><p>© 2026 Food-Hunt. Built for LPU.</p><Credit /></div>
  </footer>
);

const MegaFooter: React.FC = () => {
  const { data: vendors = [] } = useVendors();
  const help = useHelpChat();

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
          <Social />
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
      <div className="fend"><p>© 2026 Food-Hunt. Built for LPU, near Phagwara and Jalandhar.</p><Credit /></div>
    </footer>
  );
};

export default MegaFooter;
