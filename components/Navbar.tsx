import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CirclePercent, MessageSquare, Moon, Store, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useUnread } from '../hooks/useUnread';
import { UserRole } from '../types';

const isHere = (pathname: string, to: string) => pathname === to || pathname.startsWith(to + '/');
const here = (pathname: string, to: string) => isHere(pathname, to) ? 'page' as const : undefined;
const Dot: React.FC<{ n: number }> = ({ n }) => n > 0 ? <em className="dot">{n > 99 ? '99+' : n}<span className="vh"> unread</span></em> : null;

const Navbar: React.FC = () => {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { pathname } = useLocation();
  const unread = useUnread();

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const links: [string, string][] = [['/vendors', 'Vendors'], ['/splits', 'Meal splits'], ['/inbox', 'Inbox']];
  if (user) links.push(['/profile', 'Profile']);
  if (user?.role === UserRole.ADMIN) links.push(['/admin', 'Admin']);

  return (
    <header className="zone">
      <nav className="top pad" aria-label="Site">
        <Link className="brand" to="/">Food-Hunt</Link>
        <div className="links">
          {links.map(([to, name]) => (
            <Link key={to} to={to} aria-current={here(pathname, to)}>{name}{to === '/inbox' && <Dot n={unread} />}</Link>
          ))}
          <button className="iconbtn" onClick={() => setTheme(isDark ? 'light' : 'dark')} aria-label={isDark ? 'Use the light theme' : 'Use the dark theme'}>
            {isDark ? <Sun /> : <Moon />}
          </button>
          {!user && pathname !== '/login' && <Link className="btn" to="/login">Sign in</Link>}
        </div>
      </nav>
    </header>
  );
};

/** Bottom bar on phones */
export const TabBar: React.FC = () => {
  const { pathname } = useLocation();
  const unread = useUnread();
  return (
    <nav className="tabs" aria-label="Main">
      <Link to="/vendors" aria-current={here(pathname, '/vendors')}><Store aria-hidden="true" /><span>Vendors</span></Link>
      <Link to="/splits" aria-current={here(pathname, '/splits')}><CirclePercent aria-hidden="true" /><span>Splits</span></Link>
      <Link to="/inbox" aria-current={here(pathname, '/inbox')}><MessageSquare aria-hidden="true" /><span>Inbox<Dot n={unread} /></span></Link>
      <Link to="/profile" aria-current={here(pathname, '/profile')}><UserIcon aria-hidden="true" /><span>You</span></Link>
    </nav>
  );
};

export default Navbar;
