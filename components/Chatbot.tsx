import React, { useState, useRef, useEffect, useMemo } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import Modal from './ui/Modal';
import { generateBotResponse } from '../services/geminiService';
import { api } from '../services/mockDatabase';
import { Link, useLocation } from 'react-router-dom';
import { Vendor } from '../types';
import { useLocation as useLocationCtx } from '../contexts/LocationContext';
import { buildLocationMap, calculateVendorDistances, formatDistance } from '../utils/location';
import { useVendors } from '../hooks/useVendors';

const HELLO = { role: 'bot' as const, text: 'Hey! Hungry? Ask me about cheap food, healthy options, or where to find pizza!' };

const Chatbot: React.FC = () => {
    const location = useLocation();
    const [isOpen, setIsOpen] = useState(false);
    const [away, setAway] = useState(false);

    useEffect(() => {
        let last = window.scrollY;
        const onScroll = () => {
            const now = window.scrollY;
            if (Math.abs(now - last) < 12) return;
            setAway(now > last && now > 80);
            last = now;
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);
    const [messages, setMessages] = useState<{ role: 'user' | 'bot', text: string }[]>(() => {
        const saved = sessionStorage.getItem('foodiebot_messages');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error("Failed to parse saved messages", e);
            }
        }
        return [HELLO];
    });

    // Chats used to be kept for good. Clear any left from before.
    useEffect(() => { localStorage.removeItem('foodiebot_messages'); }, []);

    // The chat survives a refresh, but closing the tab ends it
    useEffect(() => {
        sessionStorage.setItem('foodiebot_messages', JSON.stringify(messages));
    }, [messages]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    // TanStack Query: cached vendor data (shared with VendorList, MealSplits, etc.)
    const { data: queriedVendors } = useVendors();
    const vendors = queriedVendors ?? [];

    // Location context for nearby vendor recommendations
    const { userCoords, selectedLabel, campusLocations } = useLocationCtx();
    const locationMap = useMemo(() => buildLocationMap(campusLocations), [campusLocations]);

    // Hide chatbot on admin pages
    const isAdminPage = location.pathname.startsWith('/admin');

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, loading, isOpen]);

    const handleSend = async (preset?: string) => {
        const userMsg = (preset ?? input).trim();
        if (!userMsg || loading) return;

        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setInput('');
        setLoading(true);

        try {
            // Get context for the bot safely
            let context = '';
            try {
                // Fetch ALL context data in parallel
                const [vendorsRes, menusRes, reviewsRes, splitsRes] = await Promise.all([
                    api.vendors.getAll(),
                    api.menus.getAll(),
                    api.reviews.getRecent(15),
                    api.splits.getAll()
                ]);

                let contextObj = {
                    vendors: [] as any[],
                    menu_items: [] as any[],
                    recent_reviews: [] as any[],
                    active_splits: [] as any[]
                };

                if (vendorsRes.success && vendorsRes.data) {
                    contextObj.vendors = vendorsRes.data.map(v => ({
                        id: v.id,
                        name: v.name,
                        cuisine: v.cuisine,
                        location: v.location,
                        price: v.avg_price_per_meal,
                        popular_item: v.recommended_item_name
                    }));
                }

                if (menusRes.success && menusRes.data) {
                    // Group menus by vendor for efficiency is implied by providing vendor_id
                    // But to save tokens, we might just list popular ones or list with vendor_id
                    // Let's list simplified items:
                    contextObj.menu_items = menusRes.data.map(m => ({
                        vendor_id: m.vendor_id,
                        name: m.name,
                        price: m.price,
                        recommended: m.is_recommended
                    }));
                }

                if (reviewsRes.success && reviewsRes.data) {
                    contextObj.recent_reviews = reviewsRes.data.map(r => ({
                        vendor_id: r.vendor_id,
                        rating: r.rating,
                        text: r.review_text.substring(0, 100) // Truncate
                    }));
                }

                if (splitsRes.success && splitsRes.data) {
                    contextObj.active_splits = splitsRes.data.map(s => ({
                        vendor: s.vendor_name,
                        dish: s.dish_name,
                        time: s.split_time,
                        needed: s.people_needed - (s.participants_count ?? (s.participants?.length || 0))
                    }));
                }

                context = JSON.stringify(contextObj);

                // Inject location-based context if available
                if (userCoords && locationMap.size > 0 && vendorsRes.success && vendorsRes.data) {
                  const distances = calculateVendorDistances(vendorsRes.data, locationMap, userCoords.latitude, userCoords.longitude);
                  const sorted = [...vendorsRes.data]
                    .map(v => ({ name: v.name, distance: distances.get(v.id) ?? Infinity }))
                    .filter(v => v.distance < Infinity)
                    .sort((a, b) => a.distance - b.distance)
                    .slice(0, 8)
                    .map(v => ({ name: v.name, distance: formatDistance(v.distance) }));

                  const locationContext = {
                    user_is_near: selectedLabel,
                    closest_vendors: sorted,
                  };
                  // Append to existing context
                  const parsed = JSON.parse(context);
                  parsed.user_location = locationContext;
                  context = JSON.stringify(parsed);
                }
            } catch (err) {
                console.error("Error fetching context:", err);
            }

            const reply = await generateBotResponse(userMsg, context);

            if (!reply) throw new Error("Empty response");

            // Helper to strip markdown (safely)
            const cleanMarkdown = (text: string) => {
                if (typeof text !== 'string') return '';
                return text
                    .replace(/[*_#`]/g, '')          // Remove all markdown symbols
                    .replace(/\n\s*-\s/g, '\n\u2022 ') // Replace dash lists
                    .trim();
            };

            setMessages(prev => [...prev, { role: 'bot', text: cleanMarkdown(reply) }]);
        } catch (error) {
            console.error("Chatbot Error:", error);
            setMessages(prev => [...prev, { role: 'bot', text: "Sorry, I'm having a bit of trouble connecting right now. Please try again." }]);
        } finally {
            setLoading(false);
        }
    };

    // Helper to render text with clickable vendor links
    const renderMessageWithLinks = (text: string, role: string) => {
        if (role === 'user' || vendors.length === 0) return text;

        // Find known vendor names
        // Sort by length desc to match "Burger King" before "Burger"
        const sortedVendors = [...vendors].sort((a, b) => b.name.length - a.name.length);

        // Create a regex pattern
        // Escape special regex chars in names if any
        const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = new RegExp(`(${sortedVendors.map(v => escapeRegExp(v.name)).join('|')})`, 'gi');

        const parts = text.split(pattern);

        return parts.map((part, i) => {
            const vendor = vendors.find(v => v.name.toLowerCase() === part.toLowerCase());
            if (vendor) {
                return (
                    <Link
                        key={i}
                        to={`/vendors/${vendor.id}`}
                        onClick={() => setIsOpen(false)}
                    >
                        {part}
                    </Link>
                );
            }
            return part;
        });
    };

    if (isAdminPage) return null;

    return (
        <>
            <button className={`bot ${away ? 'away' : ''}`} onClick={() => setIsOpen(true)}><MessageSquare aria-hidden="true" /><span>Ask FoodieBot</span></button>
            {isOpen && (
                <Modal title="FoodieBot" corner bare onClose={() => setIsOpen(false)} action={<button className="plain" onClick={() => setMessages([HELLO])}>Start over</button>}>
                    <div className="msgs" ref={scrollRef} aria-live="polite">
                        {messages.map((m, idx) => (
                            <div key={idx} className={`msg ${m.role === 'user' ? 'me' : ''}`} style={{ whiteSpace: 'pre-wrap' }}>{renderMessageWithLinks(m.text, m.role)}</div>
                        ))}
                        {loading && <div className="msg soft">Looking through the menus…</div>}
                    </div>
                    {messages.length < 2 && (
                        <div className="chips">
                            {['What can I eat for ₹50?', 'Which places are quiet?', 'Where can I get rolls?'].map(q => <button key={q} onClick={() => handleSend(q)}>{q}</button>)}
                        </div>
                    )}
                    <form className="send" onSubmit={e => { e.preventDefault(); handleSend(); }}>
                        <label className="vh" htmlFor="bot-input">Ask about food</label>
                        <input id="bot-input" className="box" placeholder="Ask about food" autoComplete="off" maxLength={500} value={input} onChange={e => setInput(e.target.value)} />
                        <button className="btn" aria-label="Send" disabled={!input.trim() || loading}><Send /></button>
                    </form>
                </Modal>
            )}
        </>
    );
};

export default Chatbot;
