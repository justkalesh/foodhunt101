import React, { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/mockDatabase';
import { supabase } from '../services/supabase';
import { MealSplit, MenuItem, Vendor } from '../types';
import Band from '../components/Band';
import Modal from '../components/ui/Modal';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import { Choice, Field } from '../components/ui/Field';
import { PageLoading } from '../components/ui/LoadingSpinner';
import LocationSelector from '../components/LocationSelector';
import VerifiedBadge from '../components/VerifiedBadge';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { usePageMeta } from '../hooks/usePageMeta';
import { useVendors } from '../hooks/useVendors';
import { useLocation as useLocationCtx } from '../contexts/LocationContext';
import { buildLocationMap, haversineDistance, formatDistance } from '../utils/location';
import { clock, nearDay, place, rs } from '../utils/format';
import { notify } from '../utils/notify';

const today = () => new Date().toLocaleDateString('en-CA');
const noteFor = (d: Date) => d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const codeOf = (split: MealSplit) => split.id.slice(-6).toUpperCase();
const countOf = (split: MealSplit) => split.participants_count ?? (split.participants || []).length;

/** An order handed over from a vendor page */
interface Prefill { vendorId: string; dish: string; price: number }

// ============================================
// START A SPLIT
// ============================================
interface CreateProps {
  onClose: () => void;
  /** Resolves to true once the split is saved */
  onSubmit: (split: { dish: string; vendor: Vendor; price: number; people: number; timeNote: string; splitTime: string }) => Promise<boolean>;
  vendors: Vendor[];
  prefill?: Prefill;
}

const priceOf = (i: MenuItem) => i.price > 0 ? i.price : Math.min(...[i.small_price, i.medium_price, i.large_price, i.xl_price].filter((n): n is number => !!n), Infinity);

const CreateSplitModal: React.FC<CreateProps> = ({ onClose, onSubmit, vendors, prefill }) => {
  const given = vendors.find(v => v.id === prefill?.vendorId) || null;
  const [vendor, setVendor] = useState<Vendor | null>(given);
  const [vendorSearch, setVendorSearch] = useState(given?.name || '');
  const [dish, setDish] = useState(prefill?.dish || '');
  const [price, setPrice] = useState(prefill?.price ? String(prefill.price) : '');
  const [people, setPeople] = useState(prefill ? '2' : '4');
  const [date, setDate] = useState(today());
  const [time, setTime] = useState('');
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [list, setList] = useState<'vendor' | 'dish' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!vendor) { setMenu([]); return; }
    let current = true;
    api.vendors.getMenuItems(vendor.id).then(res => { if (current) setMenu(res.success && res.data ? res.data : []); });
    return () => { current = false; };
  }, [vendor?.id]);

  const found = vendors.filter(v => v.is_active !== false && v.name.toLowerCase().includes(vendorSearch.trim().toLowerCase()));
  const dishes = dish.trim() ? menu.filter(i => i.name.toLowerCase().includes(dish.trim().toLowerCase()) && i.name !== dish).slice(0, 20) : [];
  const total = parseFloat(price), n = parseInt(people);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor) { notify.bad('Pick a stall from the list first.'); return; }
    const when = new Date(`${date}T${time}`);
    if (!(when > new Date())) { notify.bad('Pick a time that hasn’t passed yet.'); return; }
    setSaving(true);
    const ok = await onSubmit({ dish: dish.trim(), vendor, price: total, people: n, timeNote: noteFor(when), splitTime: when.toISOString() });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal title="Start a split" onClose={onClose} locked={saving}>
      <form onSubmit={submit}>
        <div className="combo" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setList(null); }}>
          <Field label="Where from?" required autoComplete="off" placeholder="Start typing a stall" value={vendorSearch}
            onFocus={() => !vendor && setList('vendor')} onChange={e => { setVendorSearch(e.target.value); setVendor(null); setList('vendor'); }} />
          {list === 'vendor' && (
            <ul>
              {found.map(v => <li key={v.id}><button type="button" onClick={() => { setVendor(v); setVendorSearch(v.name); setList(null); }}><b>{v.name}</b><span>{place(v.location)}</span></button></li>)}
              {!found.length && <li><p>No stall by that name.</p></li>}
            </ul>
          )}
        </div>
        <div className="combo" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setList(null); }}>
          <Field label="What are you ordering?" required minLength={2} maxLength={150} autoComplete="off" placeholder="Paneer roll and fries" value={dish}
            onChange={e => { setDish(e.target.value); setList('dish'); }} />
          {list === 'dish' && dishes.length > 0 && (
            <ul>
              {dishes.map(i => <li key={i.id}><button type="button" onClick={() => { setDish(i.name); if (priceOf(i) < Infinity) setPrice(String(priceOf(i))); setList(null); }}><b>{i.name}</b><span className="num">{priceOf(i) < Infinity ? rs(priceOf(i)) : ''}</span></button></li>)}
            </ul>
          )}
        </div>
        <div className="two">
          <Field label="Total bill (₹)" type="number" inputMode="numeric" min={1} required value={price} onChange={e => setPrice(e.target.value)} />
          <Choice label="People, including you" options={[2, 3, 4, 5, 6, 7, 8, 9, 10]} value={people} onChange={e => setPeople(e.target.value)} />
        </div>
        <div className="two">
          <Field label="Date" type="date" required min={today()} value={date} onChange={e => setDate(e.target.value)} />
          <Field label="Time" type="time" required value={time} onChange={e => setTime(e.target.value)} />
        </div>
        <p className="sumup" aria-live="polite">{total > 0 ? `Each of you pays ${rs(total / n)}.` : 'Add a total to see each share.'}</p>
        <button className="btn wide" disabled={saving}>{saving ? 'Posting…' : 'Post this split'}</button>
      </form>
    </Modal>
  );
};

// ============================================
// EDIT A SPLIT (people and time only)
// ============================================
const EditSplitModal: React.FC<{ split: MealSplit; onClose: () => void; onSave: (people: number, when: Date) => Promise<boolean> }> = ({ split, onClose, onSave }) => {
  const start = new Date(split.split_time || Date.now());
  const [people, setPeople] = useState(String(split.people_needed));
  const [date, setDate] = useState(start.toLocaleDateString('en-CA'));
  const [time, setTime] = useState(start.toTimeString().slice(0, 5));
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const when = new Date(`${date}T${time}`);
    if (!(when > new Date())) { notify.bad('Pick a time that hasn’t passed yet.'); return; }
    setSaving(true);
    const ok = await onSave(parseInt(people), when);
    setSaving(false);
    if (ok) onClose();
  };
  return (
    <Modal title="Edit your split" onClose={onClose} locked={saving}>
      <form onSubmit={submit}>
        <p><b>{split.dish_name}</b> from {split.vendor_name}, {rs(split.total_price)} in total.</p>
        <Choice label="People, including you" options={[2, 3, 4, 5, 6, 7, 8, 9, 10].filter(x => x >= countOf(split))} value={people} onChange={e => setPeople(e.target.value)} />
        <div className="two">
          <Field label="Date" type="date" required min={today()} value={date} onChange={e => setDate(e.target.value)} />
          <Field label="Time" type="time" required value={time} onChange={e => setTime(e.target.value)} />
        </div>
        <p className="sumup" aria-live="polite">Each of you pays {rs(split.total_price / parseInt(people))}.</p>
        <button className="btn wide" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Modal>
  );
};

// ============================================
// MAIN COMPONENT
// ============================================
const MealSplits: React.FC = () => {
  usePageMeta({
    title: 'Meal Splits — Share Food & Save Money | Food-Hunt',
    description: 'Find people to split meals with at LPU campus. Save up to 50% on food by sharing with fellow students. Join or create a meal split today.',
    canonicalPath: '/splits',
  });
  const { user, updateUser, isEmailVerified } = useAuth();
  const { permissionStatus, requestPermission } = usePushNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  // TanStack Query: cached vendor data
  const { data: queriedVendors } = useVendors();
  const [splits, setSplits] = useState<MealSplit[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  // Splits I've asked to join and am waiting on, and the request behind each one
  const [myRequests, setMyRequests] = useState<string[]>([]);
  const requestIds = useRef<Record<string, string>>({});
  // A request being sent or withdrawn: its button shows a spinner and can't be tapped again
  const [busy, setBusy] = useState<Record<string, 'join' | 'leave'>>({});
  const settle = (splitId: string) => setBusy(b => { const { [splitId]: _, ...rest } = b; return rest; });
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Filter states
  const [filterVendor, setFilterVendor] = useState('');
  const [prefill, setPrefill] = useState<Prefill | undefined>();
  const [editing, setEditing] = useState<MealSplit | null>(null);
  const [filterDate, setFilterDate] = useState('');
  const [sortBy, setSortBy] = useState<'time' | 'price' | 'slots'>('time');
  // Everyone in a split who has the badge: hosts and the people who joined
  const [verifiedMembers, setVerifiedMembers] = useState<Set<string>>(new Set());
  const [nearMe, setNearMe] = useState(false);
  const [unfolded, setUnfolded] = useState(false);

  // Location context for Near Me filter
  const { userCoords, campusLocations } = useLocationCtx();
  const locationMap = useMemo(() => buildLocationMap(campusLocations), [campusLocations]);

  // Confirmation modal states
  const [pendingAction, setPendingAction] = useState<{
    type: 'leave' | 'complete' | 'delete';
    split: MealSplit;
    message: string;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Sync vendors from query cache
  useEffect(() => {
    if (queriedVendors) setVendors(queriedVendors);
  }, [queriedVendors]);

  useEffect(() => {
    fetchData();
  }, []);

  // Links from chat mentions look like /splits?search=ABC123
  useEffect(() => {
    const search = params.get('search');
    if (search) setFilterVendor(search);
  }, [params]);

  // "Split this order" on a vendor page lands here with the order filled in
  useEffect(() => {
    const order = (location.state as { create?: Prefill } | null)?.create;
    if (!order || !queriedVendors) return;
    if (user) { setPrefill(order); setIsModalOpen(true); } else setShowAuthModal(true);
    navigate('/splits', { replace: true, state: null });
  }, [location.state, queriedVendors]);

  const fetchData = async () => {
    const splitsRes = await api.splits.getAll(user?.id);

    if (splitsRes.success && splitsRes.data) {
      const now = new Date();
      const validSplits: MealSplit[] = [];

      for (const split of splitsRes.data) {
        if (split.split_time && new Date(split.split_time) < now) {
          api.splits.delete(split.id);
        } else {
          validSplits.push(split);
        }
      }
      setSplits(validSplits);
    }

    if (user) {
      // @ts-ignore
      const reqRes = await api.splits.getMyRequests(user.id);
      if (reqRes.success && reqRes.data) {
        // Only requests still waiting for the host. Declined ones used to keep a Withdraw button.
        const waiting = reqRes.data.filter(r => r.status === 'pending');
        waiting.forEach(r => { requestIds.current[r.split_id] = r.id; });
        setMyRequests(waiting.map(r => r.split_id));
      }
    }
    setLoading(false);

    // Who has the badge, for hosts and everyone who joined
    const memberIds = [...new Set((splitsRes.data || []).flatMap((s: MealSplit) => [s.creator_id, ...(s.participants || []).map(p => p.user_id)]))];
    if (memberIds.length > 0) {
      const { data: verifiedData } = await supabase
        .from('users')
        .select('id')
        .in('id', memberIds)
        .eq('is_verified', true);
      if (verifiedData) {
        setVerifiedMembers(new Set(verifiedData.map((u: any) => u.id)));
      }
    }
  };

  // Filter & Sort Logic
  const filteredSplits = splits
    .filter(split => {
      if (split.is_closed) return false;

      const participantIds = (split.participants || []).map(p => p.user_id);
      const participantCount = split.participants_count ?? participantIds.length;
      const isFull = participantCount >= split.people_needed;
      const joined = user && participantIds.includes(user.id);
      if (isFull && !joined && split.creator_id !== user?.id) return false;

      const query = filterVendor.trim().toLowerCase();
      if (query && !`${split.vendor_name} ${split.dish_name} ${codeOf(split)}`.toLowerCase().includes(query)) {
        return false;
      }

      if (filterDate) {
        const splitDate = new Date(split.split_time || '').toLocaleDateString('en-CA');
        if (splitDate !== filterDate) return false;
      }

      return true;
    })
    .map(split => {
      // Calculate distance for the split's vendor
      let distKm = Infinity;
      if (userCoords && locationMap.size > 0) {
        const vendor = vendors.find(v => v.id === split.vendor_id);
        if (vendor) {
          const coords = locationMap.get(place(vendor.location).toLowerCase());
          if (coords) {
            distKm = haversineDistance(userCoords.latitude, userCoords.longitude, coords.latitude, coords.longitude);
          }
        }
      }
      return { ...split, _distKm: distKm };
    })
    .filter(split => {
      // Near Me filter: only show splits within 1km
      if (nearMe && split._distKm === Infinity) return false;
      if (nearMe && split._distKm > 1) return false;
      return true;
    })
    .sort((a, b) => {
      // If Near Me is active, sort by distance first
      if (nearMe) {
        return a._distKm - b._distKm;
      }
      const aCount = a.participants_count ?? (a.participants || []).length;
      const bCount = b.participants_count ?? (b.participants || []).length;
      switch (sortBy) {
        case 'price':
          return (a.total_price / a.people_needed) - (b.total_price / b.people_needed);
        case 'slots':
          return (b.people_needed - bCount) - (a.people_needed - aCount);
        case 'time':
        default:
          return new Date(a.split_time || 0).getTime() - new Date(b.split_time || 0).getTime();
      }
    });

  const handleRequestJoin = async (id: string) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (busy[id]) return;
    // One message for this split, which changes when the request is saved
    const note = `split-${id}`;
    setBusy(b => ({ ...b, [id]: 'join' }));
    notify.working('Sending your request…', note);
    const res = await api.splits.requestJoin(id, user.id);
    if (res.success && res.data) {
      requestIds.current[id] = res.data.id;
      setMyRequests(list => list.includes(id) ? list : [...list, id]);
      notify.ok('Request sent. The host will reply in your inbox.', note);
    } else {
      notify.bad(res.message, note);
    }
    settle(id);
  };

  const handleCancelRequest = async (splitId: string) => {
    if (!user || busy[splitId]) return;
    const note = `split-${splitId}`;
    setBusy(b => ({ ...b, [splitId]: 'leave' }));
    notify.working('Withdrawing your request…', note);
    let requestId = requestIds.current[splitId];
    if (!requestId) {
      const mine = await api.splits.getMyRequests(user.id);
      requestId = mine.data?.find(r => r.split_id === splitId && r.status === 'pending')?.id || '';
    }
    const res = requestId ? await api.splits.cancelRequest(requestId) : { success: false, message: 'That request has already gone. Refresh to see the latest.' };
    if (res.success) {
      delete requestIds.current[splitId];
      setMyRequests(list => list.filter(s => s !== splitId));
      notify.ok('Request withdrawn.', note);
    } else {
      notify.bad(res.message, note);
    }
    settle(splitId);
  };

  // Show leave confirmation modal
  const handleLeave = (split: MealSplit) => {
    if (!user) return;
    const participantCount = split.participants_count ?? (split.participants || []).length;
    const confirmMsg = (split.creator_id === user.id && participantCount > 1)
      ? 'You started this split, so it passes to the next person who joined.'
      : 'Your spot opens up for someone else.';
    setPendingAction({ type: 'leave', split, message: confirmMsg });
  };

  // Show complete confirmation modal
  const handleComplete = (split: MealSplit) => {
    setPendingAction({ type: 'complete', split, message: 'This closes the split for everyone in it.' });
  };

  // Show delete confirmation modal
  const handleDelete = (split: MealSplit) => {
    setPendingAction({ type: 'delete', split, message: 'It’s removed for everyone who joined. You can’t undo it.' });
  };

  // Execute the pending action
  const executeAction = async () => {
    if (!pendingAction || !user) return;
    setActionLoading(true);
    let res;

    switch (pendingAction.type) {
      case 'leave':
        res = await api.splits.leave(pendingAction.split.id, user.id);
        if (res.success) {
          updateUser({ ...user, active_split_id: null });
        }
        break;
      case 'complete':
        // @ts-ignore
        res = await api.splits.markAsComplete(pendingAction.split.id);
        break;
      case 'delete':
        res = await api.splits.delete(pendingAction.split.id);
        break;
    }

    setActionLoading(false);
    setPendingAction(null);

    if (res?.success) {
      notify.ok(res.message);
      fetchData();
    } else if (res) {
      notify.bad(res.message);
    }
  };

  const handleCreate: CreateProps['onSubmit'] = async ({ dish, vendor, price, people, timeNote, splitTime }) => {
    if (!user) { navigate('/login'); return false; }
    if (!isEmailVerified) {
      notify.bad('Verify your email address first. We sent you a link when you signed up.');
      return false;
    }
    const res = await api.splits.create({
      creator_id: user.id,
      creator_name: user.name,
      vendor_id: vendor.id,
      vendor_name: vendor.name,
      dish_name: dish,
      total_price: price,
      people_needed: people,
      time_note: timeNote,
      split_time: splitTime,
    });
    if (!res.success || !res.data) { notify.bad(res.message); return false; }
    updateUser({ ...user, active_split_id: res.data.id });
    fetchData();
    notify.ok('Your split is up.');
    return true;
  };

  const handleEdit = async (people: number, when: Date) => {
    if (!user || !editing) return false;
    const res = await api.splits.update(editing.id, user.id, { people_needed: people, split_time: when.toISOString(), time_note: noteFor(when) });
    if (!res.success) { notify.bad(res.message); return false; }
    fetchData();
    notify.ok('Split updated.');
    return true;
  };

  const shareSplit = async (split: MealSplit) => {
    const text = `${split.dish_name} at ${split.vendor_name}, ${rs(split.total_price / split.people_needed)} each. Join my meal split on Food-Hunt!`;
    const url = `${window.location.origin}/splits?search=${codeOf(split)}`;
    if (navigator.share) {
      try { await navigator.share({ title: `Food-Hunt: ${split.dish_name}`, text, url }); } catch { /* closed the share sheet */ }
      return;
    }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    notify.ok('Copied. Paste it anywhere to share.');
  };

  const start = () => {
    if (!user) { setShowAuthModal(true); return; }
    setPrefill(undefined);
    setIsModalOpen(true);
  };

  if (loading) return <PageLoading title="Who’s hungry?" message="Seeing who’s hungry…" />;

  const clearFilters = () => {
    setFilterVendor('');
    setFilterDate('');
    setSortBy('time');
    setNearMe(false);
    setParams({});
  };

  return (
    <>
      <Band>
        <div className="row"><h1 className="big">Who’s hungry?</h1><button className="btn" onClick={start}>Start a split</button></div>
        <div className={`finder ${unfolded ? 'unfolded' : ''}`}>
        <div className="filters">
          <div className="field">
            <label htmlFor="sq">Dish, stall or code</label>
            <input id="sq" type="search" autoComplete="off" placeholder="Try momos" value={filterVendor} onChange={e => setFilterVendor(e.target.value)} />
          </div>
          <button className="btn line foldbtn" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>Filters{Number(!!filterDate) + Number(nearMe) ? ` (${Number(!!filterDate) + Number(nearMe)})` : ''}</button>
          <div className="fold"><Field label="Day" type="date" min={today()} value={filterDate} onChange={e => setFilterDate(e.target.value)} /></div>
          <div className="fold"><Choice label="Sort by" value={sortBy} options={[['time', 'Soonest first'], ['price', 'Cheapest share'], ['slots', 'Most spots open']]} onChange={e => setSortBy(e.target.value as 'time' | 'price' | 'slots')} /></div>
        </div>
        <div className="under fold">
          <label className="check"><input type="checkbox" checked={nearMe} onChange={e => setNearMe(e.target.checked)} /> Within 1 km of me</label>
          <LocationSelector onPick={() => setNearMe(true)} />
        </div>
        </div>
      </Band>

      <div className="pad">
        {permissionStatus === 'default' && (
          <p className="nudge">Get a ping when someone joins or messages you. <button onClick={requestPermission}>Turn on notifications</button></p>
        )}
        {(filterVendor || filterDate || nearMe) && (
          <div className="row tally"><p className="soft" aria-live="polite">{filteredSplits.length} {filteredSplits.length === 1 ? 'split' : 'splits'}{nearMe && !userCoords ? '. Tell us where you are to see splits near you.' : ''}</p><button className="plain" onClick={clearFilters}>Clear filters</button></div>
        )}

        <div className="bills">
          {filteredSplits.map(split => {
            const vendor = vendors.find(v => v.id === split.vendor_id);
            const ids = (split.participants || []).map(p => p.user_id);
            const mine = !!user && split.creator_id === user.id;
            const joined = !!user && ids.includes(user.id);
            const requested = myRequests.includes(split.id) && !joined;
            // Whoever started it sits first
            const seats = [...ids].sort((a, b) => Number(b === split.creator_id) - Number(a === split.creator_id));
            const open = Math.max(0, split.people_needed - seats.length - (requested ? 1 : 0));
            const full = seats.length >= split.people_needed;

            return (
              <article className="bill" key={split.id}>
                <time dateTime={split.split_time}>{split.split_time ? <>{clock(split.split_time)}<small>{nearDay(split.split_time)}</small></> : split.time_note}</time>
                <div>
                  <h2 className="mid named">{verifiedMembers.has(split.creator_id) && <VerifiedBadge label="Verified host" />}<span>{split.dish_name}</span></h2>
                  <p>
                    <Link to={`/vendors/${split.vendor_id}`}>{split.vendor_name}</Link>{vendor && `, ${place(vendor.location)}`}{split._distKm < Infinity && `, ${formatDistance(split._distKm)} away`}. {rs(split.total_price)} in total.
                  </p>
                  <div className="seats">
                    {/* Splits are anonymous: names only appear in the chat that opens when someone asks to join */}
                    {seats.map(id => id === user?.id
                      ? <div className="seat you named" key={id}><span className="cut">You</span>{verifiedMembers.has(id) && <VerifiedBadge />}</div>
                      : <div className="seat named" key={id}><span className="cut">{id === split.creator_id ? 'Host' : 'Taken'}</span>{verifiedMembers.has(id) && <VerifiedBadge />}</div>)}
                    {requested && <div className="seat cut you">You, waiting</div>}
                    {Array.from({ length: open }, (_, i) => <div className="seat open cut" key={i}>Open</div>)}
                  </div>
                  <p className="mini">
                    <button className="plain" onClick={() => shareSplit(split)}>Share</button>
                    {mine && <button className="plain" onClick={() => setEditing(split)}>Edit</button>}
                    {mine && joined && <button className="plain" onClick={() => handleLeave(split)}>Leave</button>}
                    {(mine || user?.role === 'admin') && <button className="plain" onClick={() => handleDelete(split)}>Cancel split</button>}
                    <span className="soft">Code {codeOf(split)}</span>
                  </p>
                </div>
                <div className="each">
                  <p><b className="num">{rs(split.total_price / split.people_needed)}</b>each</p>
                  {mine ? <button className="btn" onClick={() => handleComplete(split)}>Mark as done</button>
                    : joined ? <button className="btn line" onClick={() => handleLeave(split)}>Leave</button>
                    : busy[split.id] ? <button className={`btn ${busy[split.id] === 'leave' ? 'line' : ''}`} disabled aria-busy="true"><i className="btnspin" aria-hidden="true" />{busy[split.id] === 'join' ? 'Sending…' : 'Withdrawing…'}</button>
                    : requested ? <button className="btn line" onClick={() => handleCancelRequest(split.id)}>Withdraw</button>
                    : <button className="btn" disabled={full} onClick={() => handleRequestJoin(split.id)}>{full ? 'Full' : 'Ask to join'}</button>}
                </div>
              </article>
            );
          })}
          {filteredSplits.length === 0 && (
            <div className="empty">
              <h2 className="mid">{splits.some(x => !x.is_closed) ? 'No splits match that' : 'No one’s splitting yet'}</h2>
              <p>Start one and someone nearby can join you.</p>
              <button className="btn" onClick={start}>Start a split</button>
            </div>
          )}
        </div>
      </div>

      <section className="how fix" aria-labelledby="how">
        <div className="pad">
          <h2 className="big" id="how">How it works</h2>
          <ol>
            <li><b aria-hidden="true">1</b><div><h3 className="small">Find a split</h3><p>Pick one that’s going, or start your own for a dish you want.</p></div></li>
            <li><b aria-hidden="true">2</b><div><h3 className="small">Ask to join</h3><p>No names are shown here. A chat opens with the host, and they say yes or no.</p></div></li>
            <li><b aria-hidden="true">3</b><div><h3 className="small">Share and save</h3><p>Meet at the stall, share the food, and each pay your part.</p></div></li>
          </ol>
        </div>
      </section>

      {isModalOpen && <CreateSplitModal onClose={() => setIsModalOpen(false)} onSubmit={handleCreate} vendors={vendors} prefill={prefill} />}
      {editing && <EditSplitModal split={editing} onClose={() => setEditing(null)} onSave={handleEdit} />}

      <ConfirmationModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onConfirm={() => { setShowAuthModal(false); navigate('/login'); }}
        title="Sign in first"
        message="You need an account to start or join a split, so you can chat and plan the meal."
        confirmText="Sign in"
        cancelText="Not now"
        variant="default"
      />
      <ConfirmationModal
        isOpen={!!pendingAction}
        onClose={() => setPendingAction(null)}
        onConfirm={executeAction}
        title={pendingAction?.type === 'delete' ? 'Cancel this split?' : pendingAction?.type === 'leave' ? 'Leave this split?' : 'All done?'}
        message={pendingAction?.message || ''}
        confirmText={pendingAction?.type === 'delete' ? 'Cancel split' : pendingAction?.type === 'leave' ? 'Leave split' : 'Mark as done'}
        cancelText="Go back"
        variant={pendingAction?.type === 'complete' ? 'default' : 'danger'}
        isLoading={actionLoading}
      />
    </>
  );
};

export default MealSplits;
