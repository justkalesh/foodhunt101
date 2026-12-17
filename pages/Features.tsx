import React from 'react';
import { Link } from 'react-router-dom';
import { Reading } from '../components/Band';
import { LPU_VERIFICATION_ON } from '../server/switches.js';
import { usePageMeta } from '../hooks/usePageMeta';

const FEATURES: { name: string; text: string; to?: string; link?: string }[] = [
  { name: 'Every stall, with its real menu', text: 'Browse every food spot on campus with menus, prices and student reviews. Filter by cuisine, price and place.', to: '/vendors', link: 'Find a stall' },
  { name: 'Meal splits', text: 'Post a split or join one. Share family pizzas, thalis and combos, pay less, and meet people while you’re at it.', to: '/splits', link: 'See today’s splits' },
  { name: 'FoodieBot', text: 'Ask for “butter chicken under ₹100”. It looks through the stalls, menus and open splits on campus and suggests where to go.' },
  { name: 'Chat', text: 'Plan with your split partners. Mention a stall with @, share a split with #, and accept or decline requests right there.', to: '/inbox', link: 'Open your inbox' },
  LPU_VERIFICATION_ON
    ? { name: 'Verified profiles', text: 'Confirm your LPU email to get a badge, so people know they’re eating with a real student.', to: '/profile', link: 'Get verified' }
    : { name: 'Verified profiles (coming soon)', text: 'We’re working on a badge that shows you’re a real LPU student, so people know who they’re eating with.' },
  { name: 'Menu scanner', text: 'Admins photograph a stall’s menu, and every item, price and size is read off it. No typing.' },
];

const Features: React.FC = () => {
  usePageMeta({
    title: 'Features — Food-Hunt | Everything You Need on Campus',
    description: 'Explore Food-Hunt features: vendor discovery, meal splitting, AI food assistant, real-time chat, menu scanning, and verified profiles. Built for LPU students.',
    canonicalPath: '/features',
  });
  return (
    <Reading title="What it does">
      <ul className="feat">
        {FEATURES.map(f => (
          <li key={f.name}><h2 className="mid">{f.name}</h2><div><p>{f.text}</p>{f.to && <Link to={f.to}>{f.link}</Link>}</div></li>
        ))}
      </ul>
      <h2>What it isn’t</h2>
      <p>It’s not a delivery app. There are no delivery fees and no middlemen: you walk, eat and meet people. It’s made for campus, so you see how busy a stall is and which food court it’s in. Your location is only used when you ask for it, and your food choices aren’t sold to advertisers. And it’s built to cope with slow campus Wi-Fi, even offline.</p>
      <h2>Built with</h2>
      <p>React, TypeScript, Vite, Supabase, PostgreSQL, Firebase, Gemini, TanStack Query, Capacitor and Cloudflare.</p>
    </Reading>
  );
};

export default Features;
