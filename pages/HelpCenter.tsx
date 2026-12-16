import React from 'react';
import { Link } from 'react-router-dom';
import { Reading } from '../components/Band';
import { useHelpChat } from '../components/MegaFooter';
import { usePageMeta } from '../hooks/usePageMeta';

const HelpCenter: React.FC = () => {
  usePageMeta({
    title: 'Help Center — Food-Hunt',
    description: 'Get help with Food-Hunt. Find FAQs, guides, and contact our support team.',
    canonicalPath: '/help',
  });
  const help = useHelpChat();
  return (
    <Reading title="Need a hand?">
      <p>Most answers are in the <Link to="/faq">FAQs</Link>. If yours isn’t, chat with us or email <a href="mailto:foodhunt101lpu@gmail.com">foodhunt101lpu@gmail.com</a>.</p>
      <p><button className="btn" onClick={help}>Chat with the team</button></p>
    </Reading>
  );
};

export default HelpCenter;
