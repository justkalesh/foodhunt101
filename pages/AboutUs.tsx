import React from 'react';
import { Link } from 'react-router-dom';
import { Github, Instagram, Linkedin, Mail } from 'lucide-react';
import Band from '../components/Band';
import { useVendors } from '../hooks/useVendors';
import { usePageMeta } from '../hooks/usePageMeta';
import { place, rs } from '../utils/format';

const CONTACT = [
  { name: 'LinkedIn', handle: 'justkalesh', href: 'https://www.linkedin.com/in/justkalesh/', Icon: Linkedin },
  { name: 'GitHub', handle: 'justkalesh', href: 'https://github.com/justkalesh', Icon: Github },
  { name: 'Instagram', handle: '@kalash.who', href: 'https://www.instagram.com/kalash.who/', Icon: Instagram },
  { name: 'Email', handle: 'justkalesh@gmail.com', href: 'mailto:justkalesh@gmail.com', Icon: Mail },
];

const AboutUs: React.FC = () => {
  usePageMeta({
    title: 'About Food-Hunt — Our Story',
    description: 'Learn about Food-Hunt, the campus food discovery platform built for LPU students. Meet the developer and discover our mission.',
    canonicalPath: '/about',
  });
  const { data = [] } = useVendors();
  const stalls = data.filter(v => v.is_active !== false);
  const places = new Set(stalls.map(v => place(v.location)).filter(Boolean)).size;
  const prices = stalls.map(v => v.avg_price_per_meal).filter(n => n > 0);

  return (
    <>
      <Band>
        <h1 className="giant">Good&nbsp;food. Good&nbsp;company.</h1>
        <p className="lead">Food-Hunt helps LPU students find a meal they can afford, and someone to share it with.</p>
      </Band>

      <section className="signs pad" aria-label="What Food-Hunt does">
        <Link className="sign s1" to="/vendors">
          <b className="num">{stalls.length || 'All'}</b>
          <h2 className="mid">stalls to pick from</h2>
          <p>Reviews, ratings and how busy each one is{places > 1 ? `, across ${places} spots on campus` : ''}.</p>
        </Link>
        <Link className="sign s2" to="/vendors">
          <b className="num">{prices.length ? rs(Math.min(...prices)) : 'Real'}</b>
          <h2 className="mid">{prices.length ? 'cheapest usual meal' : 'prices on every menu'}</h2>
          <p>See the full menu with prices before you walk over.</p>
        </Link>
        <Link className="sign s3" to="/splits">
          <b>½</b>
          <h2 className="mid">the bill when you split</h2>
          <p>Share a big order with another student and pay only your part.</p>
        </Link>
      </section>

      <section className="maker" aria-labelledby="maker">
        <div className="pad">
          <div className="shotframe"><img src="/developer.jpg" alt="Kalash Mani Tripathi" width={400} height={400} loading="lazy" /></div>
          <div>
            <h2 className="big" id="maker">Kalash Mani Tripathi</h2>
            <p className="role">Founder, <a href="https://buildingitlive.com" target="_blank" rel="noopener noreferrer">Building It Live</a> (<a href="mailto:buildingitlive@gmail.com">buildingitlive@gmail.com</a>)</p>
            <p>I’m a Computer Science undergraduate and full stack developer. Finding good food on campus was a struggle, and so was finding someone to share it with, so I built Food-Hunt to fix both.</p>
            <p>I’m always learning and trying new things. Come say hello.</p>
            <ul className="reach">
              {CONTACT.map(({ name, handle, href, Icon }) => (
                <li key={name}><a href={href} {...(href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}><Icon aria-hidden="true" /><span><b>{name}</b><small>{handle}</small></span></a></li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="hungry fix pad">
        <h2 className="big">Hungry yet?</h2>
        <div><Link className="btn" to="/vendors">Explore vendors</Link><Link className="btn line" to="/splits">Join a split</Link></div>
        <p><Link to="/team">Our team</Link><Link to="/careers">Careers</Link><Link to="/features">All features</Link></p>
      </section>
    </>
  );
};

export default AboutUs;
