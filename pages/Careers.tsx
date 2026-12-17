import React from 'react';
import { Link } from 'react-router-dom';
import { Reading } from '../components/Band';
import { usePageMeta } from '../hooks/usePageMeta';

const Careers: React.FC = () => {
  usePageMeta({
    title: 'Careers — Food-Hunt',
    description: 'Explore career opportunities at Food-Hunt. Join our team and help us build the best campus food discovery platform.',
    canonicalPath: '/careers',
  });
  return (
    <Reading title="Careers" lead="We’re still working on this page.">
      <p>Interested in joining us? Check back for openings.</p>
      <p><Link className="btn" to="/">Back to home</Link></p>
    </Reading>
  );
};

export default Careers;
