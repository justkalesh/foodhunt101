import React, { useLayoutEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CirclePercent, House, MessageSquare, Moon, Store, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useUnread } from '../hooks/useUnread';
import { UserRole } from '../types';

const isHere = (pathname: string, to: string) => pathname === to || pathname.startsWith(to + '/');
const here = (pathname: string, to: string) => isHere(pathname, to) ? 'page' as const : undefined;
const Dot: React.FC<{ n: number }> = ({ n }) => n > 0 ? <em className="dot">{n > 99 ? '99+' : n}<span className="vh"> unread</span></em> : null;

/** Moves the underline under the current page's name instead of switching it on and off */
const useSlide = (deps: unknown[]) => {
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const link = box.current?.querySelector<HTMLElement>('a[aria-current]');
      if (!bar.current) return;
      bar.current.style.opacity = link ? '1' : '0';
      if (link) { bar.current.style.width = `${link.offsetWidth}px`; bar.current.style.transform = `translateX(${link.offsetLeft}px)`; }
    };
    place();
    window.addEventListener('resize', place);
    document.fonts?.ready.then(place);
    return () => window.removeEventListener('resize', place);
  }, deps);
  return { box, bar };
};

const Navbar: React.FC = () => {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { pathname } = useLocation();
  const unread = useUnread();

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const links: [string, string][] = [['/vendors', 'Vendors'], ['/splits', 'Meal splits'], ['/inbox', 'Inbox']];
  if (user) links.push(['/profile', 'Profile']);
  if (user?.role === UserRole.ADMIN) links.push(['/admin', 'Admin']);

  const { box, bar } = useSlide([pathname, unread, user?.id]);

  return (
    <header className="zone bar">
      <nav className="top pad" aria-label="Site">
        <Link className="brand" to="/">Food-Hunt</Link>
        <div className="links" ref={box}>
          <i className="slide" ref={bar} aria-hidden="true" />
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
  const at = pathname === '/' ? 0 : 1 + ['/vendors', '/splits', '/inbox', '/profile'].findIndex(to => isHere(pathname, to) || (to === '/profile' && (isHere(pathname, '/admin') || pathname === '/login')));
  return (
    <nav className="tabs" aria-label="Main">
      <i className="slide" aria-hidden="true" style={{ transform: `translateX(${at * 100}%)`, opacity: at < 1 && pathname !== '/' ? 0 : 1 }} />
      <Link to="/" aria-current={pathname === '/' ? 'page' : undefined}><House aria-hidden="true" /><span>Home</span></Link>
      <Link to="/vendors" aria-current={here(pathname, '/vendors')}><Store aria-hidden="true" /><span>Vendors</span></Link>
      <Link to="/splits" aria-current={here(pathname, '/splits')}><CirclePercent aria-hidden="true" /><span>Splits</span></Link>
      <Link to="/inbox" aria-current={here(pathname, '/inbox')}><MessageSquare aria-hidden="true" /><span>Inbox<Dot n={unread} /></span></Link>
      <Link to="/profile" aria-current={here(pathname, '/profile')}><UserIcon aria-hidden="true" /><span>You</span></Link>
    </nav>
  );
};

export default Navbar;
