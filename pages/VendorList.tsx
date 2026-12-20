import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Vendor } from '../types';
import Band from '../components/Band';
import { StallCard } from '../components/Stall';
import { Choice } from '../components/ui/Field';
import { PageLoading } from '../components/ui/LoadingSpinner';
import LocationSelector from '../components/LocationSelector';
import { useVendorRealtime } from '../hooks/useVendorRealtime';
import { usePageMeta } from '../hooks/usePageMeta';
import { useDishNames, useVendors } from '../hooks/useVendors';
import { useLocation } from '../contexts/LocationContext';
import { getEffectiveTrafficConfig } from '../utils/vendorStatus';
import { buildLocationMap, calculateVendorDistances, formatDistance } from '../utils/location';
import { many, place, rs } from '../utils/format';
import { completions, correction, score } from '../utils/search';

type SortBy = 'picks' | 'distance' | 'avg_asc' | 'avg_desc' | 'rating_high' | 'rating_low' | 'quiet';
const SORTS: [SortBy, string][] = [
  ['picks', 'Our picks'], ['distance', 'Nearest to me'], ['avg_asc', 'Cheapest meal'], ['avg_desc', 'Priciest meal'],
  ['rating_high', 'Best rated'], ['rating_low', 'Lowest rated'], ['quiet', 'Least busy'],
];
const CROWD: Record<string, number> = { low: 0, moderate: 1, high: 2, very_busy: 3 };

const VendorList: React.FC = () => {
  usePageMeta({
    title: 'Campus Food Vendors Near You — Food-Hunt',
    description: 'Browse every campus food vendor at LPU. Filter by dish, price, location, and discover hidden gems. Find the best food spots near you.',
    canonicalPath: '/vendors',
  });

  const [params, setParams] = useSearchParams();
  const { data: allVendors, isLoading, isError, refetch } = useVendors();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const { userCoords, campusLocations } = useLocation();

  const [search, setSearch] = useState('');
  const [maxMeal, setMaxMeal] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortBy>('picks');
  const [places, setPlaces] = useState<string[]>([]);
  const [origins, setOrigins] = useState<string[]>([]);
  const [gemsOnly, setGemsOnly] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [unfolded, setUnfolded] = useState(false);

  // Realtime updates are merged into this copy
  useEffect(() => {
    if (allVendors) setVendors(allVendors.filter(v => v.is_active !== false));
  }, [allVendors]);
  useVendorRealtime(useCallback((updated: Partial<Vendor> & { id: string }) => {
    setVendors(prev => prev.map(v => v.id === updated.id ? { ...v, ...updated } : v));
  }, []));

  // Links such as /vendors?location=CC, ?hiddenGems=true and ?max=50
  useEffect(() => {
    if (!params.toString()) return;
    const max = Number(params.get('max'));
    setPlaces(params.getAll('location').map(place).filter(Boolean));
    setGemsOnly(params.get('hiddenGems') === 'true');
    setMaxMeal(max > 0 ? max : null);
    setSearch(params.get('q') || '');
    setOrigins([]);
  }, [params]);

  const clear = () => {
    setSearch(''); setMaxMeal(null); setPlaces([]); setOrigins([]); setGemsOnly(false);
    setParams({});
  };

  const query = search.trim().toLowerCase();
  const { data: dishes } = useDishNames(query.length > 1);

  const distances = useMemo(() => {
    const map = buildLocationMap(campusLocations);
    const tidy = vendors.map(v => ({ ...v, location: place(v.location) }));
    return userCoords && map.size ? calculateVendorDistances(tidy, map, userCoords.latitude, userCoords.longitude) : new Map<string, number>();
  }, [vendors, campusLocations, userCoords?.latitude, userCoords?.longitude]);
  const km = (v: Vendor) => distances.get(v.id) ?? Infinity;

  if (isLoading) return <PageLoading title="Find a stall" kind="stalls" message="Checking every stall on campus…" />;

  const count = (key: (v: Vendor) => string) => {
    const seen = new Map<string, number>();
    vendors.forEach(v => key(v) && seen.set(key(v), (seen.get(key(v)) || 0) + 1));
    return Array.from(seen).sort((a, b) => b[1] - a[1]).map(([name]) => name);
  };
  const prices = vendors.map(v => v.avg_price_per_meal).filter(Boolean);
  const low = prices.length ? Math.floor((Math.min(...prices) - 1) / 5) * 5 : 35;
  const high = prices.length ? Math.ceil(Math.max(...prices) / 5) * 5 : 105;
  const max = maxMeal === null || maxMeal >= high ? high : Math.max(low, maxMeal);

  // Forgiving search: word starts and small typos count, and names matter most
  const matchScore = new Map<string, number>();
  if (query) for (const v of vendors) matchScore.set(v.id, score(query, { name: v.name, other: `${v.cuisine || ''} ${v.origin_tag || ''}`, dishes: dishes?.[v.id] || '' }));
  const vocabulary = [
    ...vendors.map(v => v.name), ...count(v => v.cuisine || ''), ...count(v => v.origin_tag || ''),
    ...Object.values(dishes || {}).flatMap(list => list.split('\n')).filter(Boolean),
  ];
  const ghost = search.length < 30 ? completions(search, vocabulary)[0] || '' : '';
  const acceptGhost = () => ghost && setSearch(search.trimEnd() === search ? search + ghost : search);

  const shown = vendors
    .filter(v =>
      (!query || (matchScore.get(v.id) || 0) > 0) &&
      (max === high || v.avg_price_per_meal <= max) &&
      (!places.length || places.includes(place(v.location))) &&
      (!origins.length || origins.includes(v.origin_tag)) &&
      (!gemsOnly || v.is_featured))
    .sort((a, b) => {
      // With a search and the default order, best matches come first
      if (query && sortBy === 'picks') {
        const diff = (matchScore.get(b.id) || 0) - (matchScore.get(a.id) || 0);
        if (diff) return diff;
      }
      switch (sortBy) {
        case 'distance': return km(a) === km(b) ? a.avg_price_per_meal - b.avg_price_per_meal : km(a) - km(b);
        case 'avg_asc': return a.avg_price_per_meal - b.avg_price_per_meal;
        case 'avg_desc': return b.avg_price_per_meal - a.avg_price_per_meal;
        case 'rating_high': return (b.rating_avg || 0) - (a.rating_avg || 0) || (b.rating_count || 0) - (a.rating_count || 0);
        case 'rating_low': return (a.rating_count ? a.rating_avg || 0 : 9) - (b.rating_count ? b.rating_avg || 0 : 9);
        case 'quiet': return (CROWD[getEffectiveTrafficConfig(a).key] ?? 1) - (CROWD[getEffectiveTrafficConfig(b).key] ?? 1);
        // Our picks: hidden gems first, then the order set in admin
        default: return Number(!!b.is_featured) - Number(!!a.is_featured) || (a.sort_order || 999) - (b.sort_order || 999);
      }
    });

  const fix = query && !shown.length ? correction(search, vocabulary) : null;

  const filtersOn = places.length + origins.length + Number(gemsOnly);
  const anyFilter = filtersOn > 0 || !!query || max !== high;
  const toggle = (list: string[], item: string) => list.includes(item) ? list.filter(i => i !== item) : [...list, item];

  return (
    <>
      <Band>
        <h1 className="big">Find a stall</h1>
        <div className={`finder ${unfolded ? 'unfolded' : ''}`}>
        <div className="filters">
          <div className="field">
            <label htmlFor="q">Name, dish or cuisine</label>
            <div className="ghostbox">
              <input id="q" type="search" autoComplete="off" spellCheck={false} placeholder="Try rolls, juice or chai" value={search}
                aria-describedby={ghost ? 'q-ghost' : undefined} onChange={e => setSearch(e.target.value)}
                onKeyDown={e => {
                  const atEnd = e.currentTarget.selectionStart === search.length;
                  if (ghost && atEnd && (e.key === 'Tab' || e.key === 'ArrowRight')) { e.preventDefault(); acceptGhost(); }
                }} />
              {ghost && (
                <div className="suggest" aria-hidden="true">
                  <span className="typed">{search}</span><button type="button" tabIndex={-1} onClick={acceptGhost}>{ghost}</button>
                </div>
              )}
              {ghost && <span id="q-ghost" className="vh">Suggestion: {search}{ghost}. Press Tab to use it.</span>}
            </div>
          </div>
          <button className="btn line foldbtn" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>Filters{filtersOn + Number(max !== high) ? ` (${filtersOn + Number(max !== high)})` : ''}</button>
          <div className="field fold">
            <label htmlFor="max">Average meal up to <b className="num">{max === high ? 'any price' : rs(max)}</b></label>
            <input id="max" type="range" min={low} max={high} step={5} value={max} aria-valuetext={max === high ? 'any price' : rs(max)} onChange={e => setMaxMeal(Number(e.target.value))} />
          </div>
          <div className="fold"><Choice label="Sort by" value={sortBy} options={SORTS} onChange={e => setSortBy(e.target.value as SortBy)} /></div>
        </div>
        <div className="under fold">
          <details open={moreOpen} onToggle={e => setMoreOpen(e.currentTarget.open)}>
            <summary>Place, origin and hidden gems{filtersOn ? ` (${filtersOn} on)` : ''}</summary>
            <div className="extra">
              <div>
                <h2>Place</h2>
                <div className="chips">{count(v => place(v.location)).map(p => <button key={p} aria-pressed={places.includes(p)} onClick={() => setPlaces(toggle(places, p))}>{p}</button>)}</div>
              </div>
              <div>
                <h2>Origin</h2>
                <div className="chips">{count(v => v.origin_tag).map(o => <button key={o} aria-pressed={origins.includes(o)} onClick={() => setOrigins(toggle(origins, o))}>{o}</button>)}</div>
              </div>
              <label className="check"><input type="checkbox" checked={gemsOnly} onChange={e => setGemsOnly(e.target.checked)} /> Hidden gems only</label>
            </div>
          </details>
          <LocationSelector onPick={() => setSortBy('distance')} />
        </div>
        </div>
      </Band>

      <div className="pad">
        <div className="row tally">
          <p className="soft" aria-live="polite">{many(shown.length, 'stall')}{sortBy === 'distance' && !userCoords ? '. Tell us where you are to sort by distance.' : ''}</p>
          {anyFilter && <button className="plain" onClick={clear}>Clear filters</button>}
        </div>
        {shown.length > 0 ? (
          <div className="stalls">
            {shown.map((v, i) => <StallCard key={v.id} vendor={v} eager={i < 4} away={km(v) < Infinity ? formatDistance(km(v)) : undefined} />)}
          </div>
        ) : isError ? (
          <div className="empty"><h2 className="mid">We couldn’t load the stalls</h2><p>Check your connection and try again.</p><button className="btn" onClick={() => refetch()}>Try again</button></div>
        ) : (
          <div className="empty">
            <h2 className="mid">No stall matches that</h2>
            {fix ? <p>Did you mean <button className="plain" onClick={() => setSearch(fix)}>{fix}</button>?</p> : <p>Try a higher price or a different place.</p>}
            <button className="btn" onClick={clear}>Clear filters</button>
          </div>
        )}
      </div>
    </>
  );
};

export default VendorList;
