import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { Vendor } from '../types';
import { getEffectiveTrafficConfig } from '../utils/vendorStatus';
import { place, rs } from '../utils/format';

// Photos of real signboards are wide. Square logos and stock pictures get a painted sign instead.
const SIGN_RATIO = 1.7;
const known = new Map<string, boolean>();

/** True for photos uploaded through the admin screen, which are the real signboards */
export const hasOwnPhoto = (v: Vendor) => (v.logo_url || '').includes('/storage/v1/object/public/');

export const VendorFace: React.FC<{ vendor: Vendor; eager?: boolean }> = ({ vendor, eager }) => {
  const url = vendor.logo_url || '';
  const [, redraw] = useState(0);
  const decide = (isSign: boolean) => {
    if (known.get(url) === isSign) return;
    known.set(url, isSign);
    redraw(n => n + 1);
  };

  if (!url || known.get(url) === false) {
    return <div className="face paint" aria-hidden="true">{vendor.name}</div>;
  }
  return (
    <img
      className="face" src={url} alt="" width={400} height={180} loading={eager ? 'eager' : 'lazy'}
      style={known.has(url) ? undefined : { opacity: 0 }}
      onLoad={e => decide(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight >= SIGN_RATIO)}
      onError={() => decide(false)}
    />
  );
};

export const Rating: React.FC<{ vendor: Vendor }> = ({ vendor }) => vendor.rating_count
  ? <span className="rate"><Star aria-hidden="true" />{Number(vendor.rating_avg).toFixed(1)}<span className="vh"> out of 5</span></span>
  : <span className="soft">No reviews yet</span>;

const WORDS: Record<string, string> = { low: 'Quiet', moderate: 'Steady', high: 'Busy', very_busy: 'Packed' };

/** "Quiet", "Steady", "Busy" or "Packed" */
export const busyWord = (vendor: Vendor): string => WORDS[getEffectiveTrafficConfig(vendor).key] || 'Steady';

export const StallCard: React.FC<{ vendor: Vendor; away?: string; eager?: boolean }> = ({ vendor, away, eager }) => (
  <Link className="stall" to={`/vendors/${vendor.id}`}>
    <VendorFace vendor={vendor} eager={eager} />
    <h2 className="small cut">{vendor.name}</h2>
    <div className="row"><p className="soft cut">{place(vendor.location)}</p><p><Rating vendor={vendor} /></p></div>
    <div className="row">
      <p className="price num">{rs(vendor.avg_price_per_meal)} a meal</p>
      <p className="soft">{vendor.is_accepting_orders === false ? 'Not taking orders' : `${busyWord(vendor)} now`}</p>
    </div>
    {away && <p className="soft">{away} away</p>}
  </Link>
);
