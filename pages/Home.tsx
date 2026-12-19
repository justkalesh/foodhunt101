import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { useVendors } from '../hooks/useVendors';
import { StallCard, hasOwnPhoto } from '../components/Stall';
import { StallSkeletons } from '../components/ui/LoadingSpinner';
import { rs } from '../utils/format';

const EXAMPLE_BILL = 240;

const mealForHour = (hour: number): string => {
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 19) return 'a snack';
  if (hour >= 19 && hour < 23) return 'dinner';
  return 'a late bite';
};

const Home: React.FC = () => {
  usePageMeta({
    title: 'Food-Hunt — Campus Food Discovery at LPU',
    description: 'Discover campus food vendors, split meals with friends, and save money. The ultimate campus food companion for LPU students.',
    canonicalPath: '/',
  });

  const { data, isLoading, isError, refetch } = useVendors();
  const [budget, setBudget] = useState(50);
  const [people, setPeople] = useState(3);

  const vendors = (data || []).filter(v => v.is_active !== false && v.avg_price_per_meal > 0);
  const prices = vendors.map(v => v.avg_price_per_meal);
  const low = prices.length ? Math.floor((Math.min(...prices) - 1) / 5) * 5 : 35;
  const high = prices.length ? Math.ceil(Math.max(...prices) / 5) * 5 : 105;

  const inBudget = vendors.filter(v => v.avg_price_per_meal <= budget);
  // Four at most: real signboards first, then the fullest meal the budget allows
  const picks = [...inBudget]
    .sort((a, b) => Number(hasOwnPhoto(b)) - Number(hasOwnPhoto(a)) || b.avg_price_per_meal - a.avg_price_per_meal || (b.rating_count || 0) - (a.rating_count || 0))
    .slice(0, 4);

  const answer = isLoading ? 'Checking every stall on campus…'
    : isError ? 'We couldn’t load the stalls.'
    : inBudget.length ? `${inBudget.length} of ${vendors.length} stalls average ${rs(budget)} a meal or less.`
    : 'Nothing averages that low. Slide up a little.';

  const meal = mealForHour(new Date().getHours());

  return (
    <>
      <header className="zone">
        <div className="hero pad">
          <h1 className="giant">What’s <span className="keep">{meal}</span> <span className="keep">for&nbsp;<output htmlFor="budget">{rs(budget)}</output>?</span></h1>
          <div>
            <label htmlFor="budget">{answer}</label>
            <input id="budget" type="range" min={low} max={high} step={5} value={budget} aria-valuetext={rs(budget)} onChange={e => setBudget(Number(e.target.value))} />
            <div className="ends" aria-hidden="true"><span>{rs(low)}</span><span>{rs(high)}</span></div>
          </div>
        </div>
      </header>

      <section className="picks pad" aria-label="Stalls in your budget">
        <div className="stalls">
          {isLoading && <StallSkeletons n={4} />}
          {picks.map(v => <StallCard key={v.id} vendor={v} eager />)}
        </div>
        {isError
          ? <button className="btn" onClick={() => refetch()}>Try again</button>
          : <Link className="btn" to={inBudget.length > 4 ? `/vendors?max=${budget}` : '/vendors'}>{inBudget.length > 4 ? `See all ${inBudget.length}` : 'See all vendors'}</Link>}
      </section>

      <section className="share fix pad">
        <div>
          <h2 className="big">Too much for one? Split it.</h2>
          <p>Post what you’re craving. Someone nearby joins, you share the food, and each of you pays a part.</p>
          <fieldset>
            <legend>How many of you?</legend>
            <div className="chips">
              {[2, 3, 4, 5].map(n => <button key={n} aria-pressed={n === people} onClick={() => setPeople(n)}>{n}</button>)}
            </div>
          </fieldset>
          <Link className="btn" to="/splits">Find a split</Link>
        </div>
        <div>
          <div className="parts" aria-live="polite">
            {Array.from({ length: people }, (_, i) => (
              <div className="part" key={i}><span>{i ? 'Friend' : 'You'}</span><b>{rs(EXAMPLE_BILL / people)}</b></div>
            ))}
          </div>
          <p style={{ marginTop: 10, fontSize: 17 }}>Example: a {rs(EXAMPLE_BILL)} order.</p>
        </div>
      </section>

      <section className="points pad">
        <p className="mid">Rate what you eat and earn points as you go.</p>
        <Link className="btn line" to="/features">See how it works</Link>
      </section>
    </>
  );
};

export default Home;
