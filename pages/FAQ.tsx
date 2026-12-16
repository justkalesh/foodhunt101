import React from 'react';
import { Reading } from '../components/Band';
import { useHelpChat } from '../components/MegaFooter';
import { usePageMeta } from '../hooks/usePageMeta';

const Insta = () => <a href="https://www.instagram.com/foodhunt.app/" target="_blank" rel="noopener noreferrer">Instagram</a>;

const FAQS: [string, React.ReactNode][] = [
  ['Does “splitting” mean the vendor will serve the food on two plates?', 'We can’t guarantee the vendor will divide the food for you. The app connects you to share the meal, but you’ll need to ask for extra plates when you order.'],
  ['Are the menus and prices on the app exactly the same as at the stall?', <>Prices and menu items might vary slightly when you visit. If you spot an outdated price, tell us on <Insta /> so we can fix it.</>],
  ['What should I do if I have a dispute with a vendor or another user?', 'Report it to us with valid proof. Our team will personally look into it and help resolve it.'],
  ['Do you guys also take orders?', 'Bro seriously, leave, go, get lost, “BHAK”. Jokes apart, we’re not taking orders yet. We’re focusing on connecting people for now, and plan to add pre-orders once more of you are here.'],
  ['Who is the team behind Food-Hunt?', 'It’s just me (Kalash), my laptop, and a whole lot of prompts with AI tools like Gemini and Claude.'],
  ['How does the meal split board actually work?', 'Post what you want to eat and where, or browse the splits people have already started. When you find a match, connect with the student to split the bill and the meal.'],
  ['Is Food-Hunt only for the LPU campus?', 'Yes. Right now it’s only for LPU students, and we plan to expand to other universities later.'],
  ['I’m a vendor. How do I get my menu listed?', <>Message us on <Insta /> with your stall details, and we’ll add your menu and location.</>],
];

const FAQ: React.FC = () => {
  usePageMeta({
    title: 'FAQs — Food-Hunt | Campus Food Discovery at LPU',
    description: 'Frequently asked questions about Food-Hunt — meal splitting, vendor listings, pricing, and how to get your stall listed at LPU campus.',
    canonicalPath: '/faq',
  });
  const help = useHelpChat();
  return (
    <Reading title="Questions">
      <div className="faq">{FAQS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      <h2>Still stuck?</h2>
      <p><button className="btn" onClick={help}>Chat with the team</button></p>
    </Reading>
  );
};

export default FAQ;
