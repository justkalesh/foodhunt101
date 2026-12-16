import React from 'react';
import { Link } from 'react-router-dom';
import { Reading } from '../components/Band';
import { usePageMeta } from '../hooks/usePageMeta';

const OurTeam: React.FC = () => {
  usePageMeta({
    title: 'Our Team — Food-Hunt',
    description: 'Meet the passionate foodies behind Food-Hunt who are dedicated to making campus dining better at LPU.',
    canonicalPath: '/team',
  });
  return (
    <Reading title="The team" lead="We’re still working on this page.">
      <p>Soon you’ll meet the food lovers behind Food-Hunt here. Until then, read <Link to="/about">how it started</Link>.</p>
      <p><Link className="btn" to="/">Back to home</Link></p>
    </Reading>
  );
};

export default OurTeam;
