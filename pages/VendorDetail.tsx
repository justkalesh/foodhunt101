import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, Images, MapPin, Phone, Share2, Star } from 'lucide-react';
import { api } from '../services/mockDatabase';
import { Vendor, Review, MenuItem } from '../types';
import { useAuth } from '../contexts/AuthContext';
import Band from '../components/Band';
import { VendorFace, busyWord } from '../components/Stall';
import Modal from '../components/ui/Modal';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import { PageLoading, RowSkeletons } from '../components/ui/LoadingSpinner';
import { Area } from '../components/ui/Field';
import { useVendorRealtime } from '../hooks/useVendorRealtime';
import { getEffectiveTrafficConfig } from '../utils/vendorStatus';
import { usePageMeta } from '../hooks/usePageMeta';
import { useVendor, useVendorReviews, useMenuItems as useMenuItemsQuery } from '../hooks/useVendors';
import { day, many, place, rs } from '../utils/format';
import { webUrl } from '../utils/safeUrl';
import { notify } from '../utils/notify';

const FIRST_ITEMS = 8;
const SIZES = ['small_price', 'medium_price', 'large_price', 'xl_price'] as const;
const sizesOf = (item: MenuItem) => SIZES.map(k => item[k]).filter((n): n is number => n != null && n > 0);
/** What an item costs at least: its price, or its smallest size */
const priceOf = (item: MenuItem) => item.price > 0 ? item.price : Math.min(...sizesOf(item), Infinity);

const RatingBars: React.FC<{ reviews: Review[] }> = ({ reviews }) => (
    <div className="bars">
        {[5, 4, 3, 2, 1].map(star => {
            const n = reviews.filter(r => r.rating === star).length;
            return <div key={star}><span>{many(star, 'star')}</span><i aria-hidden="true"><b style={{ width: `${(n / reviews.length) * 100}%` }} /></i><span className="num">{n}</span></div>;
        })}
    </div>
);

const VendorDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuth();
    const navigate = useNavigate();

    // TanStack Query: cached vendor, reviews, and menu items
    const { data: queriedVendor, isLoading: vendorLoading } = useVendor(id);
    const { data: queriedReviews, isLoading: reviewsLoading } = useVendorReviews(id);
    const { data: queriedMenuItems } = useMenuItemsQuery(id);

    const [vendor, setVendor] = useState<Vendor | null>(null);
    const [reviews, setReviews] = useState<Review[]>([]);
    const loading = vendorLoading || reviewsLoading;
    const [newRating, setNewRating] = useState(5);
    const [newReviewText, setNewReviewText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const menuItems = queriedMenuItems ?? null;
    const [writing, setWriting] = useState(false);
    const [showPhotos, setShowPhotos] = useState(false);
    const [brokenPhotos, setBrokenPhotos] = useState<string[]>([]);
    const [plate, setPlate] = useState<string[]>([]);
    const [showAll, setShowAll] = useState(false);
    const [view, setView] = useState<'menu' | 'reviews'>('menu');
    const [category, setCategory] = useState('');

    // A different stall starts with an empty plate
    useEffect(() => { setPlate([]); setShowAll(false); setCategory(''); setView('menu'); }, [id]);

    // Sync query data into local state (for optimistic UI updates)
    useEffect(() => {
        if (queriedVendor) setVendor(queriedVendor);
    }, [queriedVendor]);

    useEffect(() => {
        if (queriedReviews) setReviews(queriedReviews);
    }, [queriedReviews]);

    // Real-time vendor status updates
    const handleRealtimeUpdate = useCallback((updated: Partial<Vendor> & { id: string }) => {
        if (updated.id === id) {
            setVendor(prev => prev ? { ...prev, ...updated } : prev);
        }
    }, [id]);
    useVendorRealtime(handleRealtimeUpdate);

    const handleSubmitReview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !id) return;
        setSubmitting(true);
        const res = await api.vendors.addReview(id, user.id, newRating, newReviewText);
        if (res.success && res.data) {
            setReviews([res.data, ...reviews]);
            setNewReviewText('');
            setWriting(false);
            notify.ok(res.message);
            if (vendor) {
                const newCount = (vendor.rating_count || 0) + 1;
                const newAvg = ((vendor.rating_avg || 0) * (vendor.rating_count || 0) + newRating) / newCount;
                setVendor({ ...vendor, rating_avg: parseFloat(newAvg.toFixed(1)), rating_count: newCount });
            }
        } else {
            notify.bad(res.message);
        }
        setSubmitting(false);
    };

    // Delete review confirmation state
    const [deleteReviewId, setDeleteReviewId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const handleDeleteReview = async () => {
        if (!deleteReviewId) return;
        setIsDeleting(true);
        const res = await api.vendors.deleteReview(deleteReviewId);
        if (res.success) {
            setReviews(reviews.filter(r => r.id !== deleteReviewId));
            if (vendor) {
                const reviewToDelete = reviews.find(r => r.id === deleteReviewId);
                if (reviewToDelete) {
                    const newCount = (vendor.rating_count || 1) - 1;
                    const oldTotal = (vendor.rating_avg || 0) * (vendor.rating_count || 0);
                    const newAvg = newCount > 0 ? (oldTotal - reviewToDelete.rating) / newCount : 0;
                    setVendor({ ...vendor, rating_avg: parseFloat(newAvg.toFixed(1)), rating_count: newCount });
                }
            }
        } else {
            notify.bad(res.message);
        }
        setIsDeleting(false);
        setDeleteReviewId(null);
    };

    const handleShare = async () => {
        if (!vendor) return;
        if (navigator.share) {
            try {
                await navigator.share({ title: `Food Hunt - ${vendor.name}`, text: `Check out ${vendor.name} on Food Hunt!`, url: window.location.href });
            } catch (error) { console.error('Error sharing:', error); }
        } else {
            await navigator.clipboard.writeText(window.location.href);
            notify.ok('Link copied.');
        }
    };

    const handleOpenMap = async () => {
        const mapsUrl = webUrl(vendor?.maps_url);
        if (!mapsUrl) return;
        try {
            // Try Capacitor Browser plugin for native apps
            const { Browser } = await import('@capacitor/browser');
            await Browser.open({ url: mapsUrl });
        } catch {
            // Fallback: open in new tab (web or if plugin unavailable)
            window.open(mapsUrl, '_blank', 'noopener,noreferrer');
        }
    };

    // SEO: Dynamic page meta for this vendor (must be before early returns)
    usePageMeta({
        title: vendor
            ? `${vendor.name} — Food-Hunt`
            : loading ? 'Loading Vendor... — Food-Hunt' : 'Vendor Not Found — Food-Hunt',
        description: vendor
            ? (vendor.description || `Discover ${vendor.name} at ${vendor.location}. ${vendor.cuisine} cuisine starting from ₹${vendor.lowest_item_price}. Read reviews and view the menu on Food-Hunt.`)
            : 'Loading vendor details on Food-Hunt.',
        canonicalPath: `/vendors/${id}`,
        ogImage: vendor ? (vendor.logo_url || vendor.menu_image_urls?.[0] || undefined) : undefined,
    });

    // SEO: Inject JSON-LD structured data for this vendor
    useEffect(() => {
        if (!vendor) return;
        const jsonLd = {
            "@context": "https://schema.org",
            "@type": "Restaurant",
            "name": vendor.name,
            "description": vendor.description,
            "image": vendor.menu_image_urls?.[0] || vendor.logo_url,
            "url": `https://food-hunt.app/vendors/${id}`,
            "servesCuisine": vendor.cuisine,
            "priceRange": `₹${vendor.lowest_item_price} - ₹${vendor.avg_price_per_meal * 2}`,
            "address": {
                "@type": "PostalAddress",
                "addressLocality": vendor.location,
                "addressRegion": "Punjab",
                "addressCountry": "IN"
            },
            ...(vendor.rating_avg ? {
                "aggregateRating": {
                    "@type": "AggregateRating",
                    "ratingValue": vendor.rating_avg,
                    "reviewCount": vendor.rating_count || 0,
                    "bestRating": 5,
                    "worstRating": 1
                }
            } : {}),
        };

        let script = document.getElementById('vendor-jsonld') as HTMLScriptElement | null;
        if (!script) {
            script = document.createElement('script');
            script.id = 'vendor-jsonld';
            script.type = 'application/ld+json';
            document.head.appendChild(script);
        }
        script.textContent = JSON.stringify(jsonLd);

        return () => {
            const el = document.getElementById('vendor-jsonld');
            if (el) el.remove();
        };
    }, [vendor, id]);

    if (loading) return <PageLoading message="Reading the menu…" />;
    if (!vendor) {
        return (
            <>
                <Band><h1 className="big">We can’t find that stall</h1></Band>
                <div className="pad empty"><p>It may have moved, or the link is wrong.</p><Link className="btn" to="/vendors">See all vendors</Link></div>
            </>
        );
    }

    const photos = (vendor.menu_image_urls || []).map(webUrl).filter(Boolean);
    const phone = /\d{6}/.test(vendor.contact_number || '') ? vendor.contact_number.trim() : '';
    const traffic = getEffectiveTrafficConfig(vendor);
    const ratingCount = Math.max(vendor.rating_count || 0, reviews.length);

    // Group the menu by category, keeping the order items arrive in
    const items = menuItems || [];
    const groups: [string, MenuItem[]][] = [];
    for (const item of items) {
        const name = item.category || 'More';
        const group = groups.find(g => g[0] === name);
        if (group) group[1].push(item); else groups.push([name, [item]]);
    }
    const inCategory = groups.filter(g => !category || g[0] === category).flatMap(g => g[1]);
    const visible = new Set(inCategory.slice(0, showAll ? undefined : FIRST_ITEMS).map(i => i.id));

    const chosen = items.filter(i => plate.includes(i.id));
    const total = chosen.reduce((sum, i) => sum + priceOf(i), 0);
    const hasSizes = chosen.some(i => !(i.price > 0));

    const splitPlate = () => navigate('/splits', {
        state: { create: { vendorId: vendor.id, dish: chosen.map(i => i.name).join(', ').slice(0, 150), price: total } },
    });

    return (
        <>
            <Band>
                <Link className="back" to="/vendors"><ChevronLeft aria-hidden="true" />All vendors</Link>
                <div className="shop">
                    <div>
                        <h1 className="big">{vendor.name}</h1>
                        <p className="where">{place(vendor.location)}. {(vendor.cuisine || '').replace(/[- ]?food$/i, '') || 'Campus'} food{vendor.lowest_item_price ? `, from ${rs(vendor.lowest_item_price)}` : ''}.</p>
                        <div className="chips acts">
                            {phone && <a href={`tel:${phone}`}><Phone aria-hidden="true" />{phone}</a>}
                            {webUrl(vendor.maps_url) && <button onClick={handleOpenMap}><MapPin aria-hidden="true" />Maps</button>}
                            {photos.length > 0 && <button onClick={() => setShowPhotos(true)}><Images aria-hidden="true" />Photos ({photos.length})</button>}
                            <button className="only" onClick={handleShare} aria-label="Share this stall" title="Share"><Share2 aria-hidden="true" /></button>
                        </div>
                    </div>
                    <VendorFace vendor={vendor} eager />
                </div>
            </Band>

            <div className="pad">
                {vendor.is_accepting_orders === false && (
                    <p className="closed" role="status"><b>Not taking orders right now.</b> This stall is temporarily closed. Check back later.</p>
                )}
                <dl className="facts tiles">
                    <div><dt>Average meal</dt><dd className="num">{rs(vendor.avg_price_per_meal)}</dd></div>
                    <div><dt>{traffic.isLive ? 'Live right now' : 'Usually'}</dt><dd>{busyWord(vendor)}</dd></div>
                    <div><dt>Rating</dt><dd>{ratingCount ? `${Number(vendor.rating_avg || 0).toFixed(1)} from ${many(ratingCount, 'review')}` : 'No reviews yet'}</dd></div>
                    {vendor.popularity_score > 0 && <div><dt>Popularity</dt><dd className="num">{vendor.popularity_score}%</dd></div>}
                    <div><dt>Origin</dt><dd>{vendor.origin_tag}</dd></div>
                </dl>
                {vendor.description && <p className="about">{vendor.description}</p>}

                <div className="switch" role="tablist" aria-label="Menu or reviews">
                    <i className="slide" aria-hidden="true" style={{ transform: `translateX(${view === 'menu' ? 0 : 100}%)` }} />
                    <button role="tab" aria-selected={view === 'menu'} onClick={() => setView('menu')}>Menu{items.length > 0 && ` (${items.length})`}</button>
                    <button role="tab" aria-selected={view === 'reviews'} onClick={() => setView('reviews')}>Reviews ({reviews.length})</button>
                </div>

                <div className="eat">
                    {view === 'menu' && <section className="board" role="tabpanel">
                        <header>
                            <h2 className="mid">Menu</h2>
                            <p>
                                {menuItems === null ? 'Loading the menu…' : items.length ? 'Tick what you want and we’ll add it up.' : 'No menu has been added for this stall yet.'}
                                {vendor.recommended_item_name && ` The stall recommends ${vendor.recommended_item_name.replace(/\.$/, '')}.`}
                            </p>
                        </header>
                        {menuItems === null && <div style={{ padding: '0 28px 20px' }}><RowSkeletons n={4} /></div>}
                        {groups.length > 1 && (
                            <div className="chips cats" role="group" aria-label="Menu sections">
                                {['', ...groups.map(g => g[0])].map(name => (
                                    <button key={name} aria-pressed={category === name} onClick={() => { setCategory(name); setShowAll(false); }}>{name ? name.toLowerCase().replace(/^./, c => c.toUpperCase()) : 'All'}</button>
                                ))}
                            </div>
                        )}
                        <div className="dishes">
                            {groups.map(([name, list]) => {
                                const shown = list.filter(i => visible.has(i.id));
                                if (!shown.length) return null;
                                return (
                                    <React.Fragment key={name}>
                                        {groups.length > 1 && !category && <h3 className="small">{name}</h3>}
                                        {shown.map(item => {
                                            const sizes = sizesOf(item);
                                            return (
                                                <label className="dish" key={item.id}>
                                                    <input type="checkbox" checked={plate.includes(item.id)} onChange={() => setPlate(p => p.includes(item.id) ? p.filter(x => x !== item.id) : [...p, item.id])} />
                                                    <span>{item.name}{item.is_recommended && <small>Stall’s pick</small>}</span><i /><b className="num">{sizes.length ? sizes.map(rs).join(' / ') : rs(item.price)}</b>
                                                </label>
                                            );
                                        })}
                                    </React.Fragment>
                                );
                            })}
                        </div>
                        {visible.size < inCategory.length && <button className="btn more" onClick={() => setShowAll(true)}>Show all {inCategory.length} items</button>}
                        {showAll && inCategory.length > FIRST_ITEMS && <button className="btn more" onClick={() => setShowAll(false)}>Show fewer</button>}
                        {chosen.length > 0 && (
                            <div className="plate row">
                                <p aria-live="polite">Your plate: <b className="num">{rs(total)}</b>{hasSizes && ' with the smallest sizes'}<br />Split between 2, that’s {rs(total / 2)} each.</p>
                                <button className="btn" onClick={splitPlate}>Split this order</button>
                            </div>
                        )}
                    </section>}

                    {view === 'reviews' && <section className="talk" role="tabpanel">
                        <h2 className="mid">What people say</h2>
                        {reviews.length > 0 ? (
                            <>
                                <RatingBars reviews={reviews} />
                                <ul className="said">
                                    {reviews.map(rev => (
                                        <li key={rev.id}>
                                            <span className="rate"><b>{rev.rating}</b><Star aria-hidden="true" /><span className="vh">out of 5</span></span>
                                            <p>{rev.review_text}</p>
                                            <p className="soft">
                                                {rev.user_id === user?.id ? 'You, ' : rev.user_name ? `${rev.user_name}, ` : ''}{day(rev.created_at)}
                                                {user?.role === 'admin' && <> <button className="plain" onClick={() => setDeleteReviewId(rev.id)}>Delete</button></>}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        ) : (
                            <p className="soft" style={{ margin: '10px 0 18px' }}>Eaten here? Be the first to review it.</p>
                        )}
                        {user
                            ? <button className="btn line" onClick={() => setWriting(true)}>Write a review</button>
                            : <Link className="btn line" to="/login">Sign in to review</Link>}
                    </section>}
                </div>
            </div>

            {writing && (
                <Modal title={`Review ${vendor.name}`} onClose={() => setWriting(false)}>
                    <form onSubmit={handleSubmitReview}>
                        <fieldset>
                            <legend>How was it?</legend>
                            <div className="stars">
                                {[1, 2, 3, 4, 5].map(n => (
                                    <label key={n}><input type="radio" name="rating" value={n} checked={newRating === n} onChange={() => setNewRating(n)} /><span>{n} <Star aria-hidden="true" /><span className="vh">stars</span></span></label>
                                ))}
                            </div>
                        </fieldset>
                        <Area label="What should people know?" required minLength={3} maxLength={1000} value={newReviewText} onChange={e => setNewReviewText(e.target.value)} placeholder="The litti is worth the wait" />
                        <button className="btn wide" disabled={submitting}>{submitting ? 'Posting…' : 'Post review'}</button>
                    </form>
                </Modal>
            )}

            {showPhotos && (
                <Modal title={`${vendor.name} menu photos`} wide onClose={() => setShowPhotos(false)}>
                    {/* A plain column: in the dialog's grid, tall photos overlapped each other on phones */}
                    <div className="album">
                        {photos.map((url, i) => brokenPhotos.includes(url) ? null : (
                            <a key={`${i}-${url}`} href={url} target="_blank" rel="noopener noreferrer">
                                <img src={url} alt={`Menu photo ${i + 1} of ${photos.length}`} decoding="async" onError={() => setBrokenPhotos(b => [...b, url])} />
                                <span>Photo {i + 1} of {photos.length}. Tap to open full size.</span>
                            </a>
                        ))}
                        {photos.every(url => brokenPhotos.includes(url)) && <p>These photos couldn’t be loaded. Try again later.</p>}
                    </div>
                </Modal>
            )}

            <ConfirmationModal
                isOpen={!!deleteReviewId}
                onClose={() => setDeleteReviewId(null)}
                onConfirm={handleDeleteReview}
                title="Delete this review?"
                message="It’s removed for everyone. You can’t undo it."
                confirmText="Delete review"
                isLoading={isDeleting}
            />
        </>
    );
};

export default VendorDetail;
