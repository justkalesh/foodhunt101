import React from 'react';
import { Link } from 'react-router-dom';
import { Reading } from '../components/Band';
import { usePageMeta } from '../hooks/usePageMeta';

const Out: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

const AboutUs: React.FC = () => {
  usePageMeta({
    title: 'About Food-Hunt — Our Story',
    description: 'Learn about Food-Hunt, the campus food discovery platform built for LPU students. Meet the developer and discover our mission.',
    canonicalPath: '/about',
  });
  return (
    <Reading title="One student, one laptop, every stall on campus.">
      <div className="id" style={{ alignItems: 'flex-start' }}>
        <img className="pic xl" src="/developer.jpg" alt="Kalash Mani Tripathi" width={132} height={132} />
        <div style={{ display: 'grid', gap: 14, maxWidth: '40em' }}>
          <p>I’m Kalash Mani Tripathi, a Computer Science undergraduate and full stack developer. I build Food-Hunt under the name <Out href="https://buildingitlive.com">Building It Live</Out>.</p>
          <p>Finding good food on campus was a struggle, and so was finding someone to share it with. Food-Hunt fixes both: look through every stall’s menu and prices, then split the meal with another student.</p>
        </div>
      </div>
      <p>I’m always learning and trying new things, so say hello on <Out href="https://www.linkedin.com/in/justkalesh/">LinkedIn</Out>, <Out href="https://github.com/justkalesh">GitHub</Out> or <Out href="https://www.instagram.com/kalash.who/">Instagram</Out>, or <a href="mailto:parth.ie.kalash@gmail.com">send an email</a>.</p>
      <p><Link className="btn" to="/vendors">Explore vendors</Link> <Link className="btn line" to="/splits">Join a split</Link></p>
      <p className="soft">More: <Link to="/team">Team</Link>, <Link to="/careers">Careers</Link></p>
    </Reading>
  );
};

export default AboutUs;
