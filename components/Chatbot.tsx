import React, { useState, useRef, useEffect, useMemo } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import Modal from './ui/Modal';
import { generateBotResponse } from '../services/geminiService';
import { api } from '../services/mockDatabase';
import { Link, useLocation } from 'react-router-dom';
import { MealSplit, MenuItem, Review, Vendor } from '../types';
import { useLocation as useLocationCtx } from '../contexts/LocationContext';
import { buildLocationMap, calculateVendorDistances, formatDistance } from '../utils/location';
import { useVendors } from '../hooks/useVendors';
import { buildChatContext } from '../utils/chatContext';

const CONTEXT_TTL_MS = 5 * 60 * 1000;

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
    const cacheRef = useRef<{ at: number; vendors: Vendor[]; menus: MenuItem[]; reviews: Review[]; splits: MealSplit[] } | null>(null);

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
            // Reuse cached vendors/menus/reviews/splits for 5 minutes to skip repeat DB round-trips
            let context = '';
            try {
                const now = Date.now();
                let snap = cacheRef.current;
                if (!snap || now - snap.at > CONTEXT_TTL_MS) {
                    const [vendorsRes, menusRes, reviewsRes, splitsRes] = await Promise.all([
                        vendors.length ? Promise.resolve({ success: true, data: vendors }) : api.vendors.getAll(),
                        api.menus.getAll(),
                        api.reviews.getRecent(15),
                        api.splits.getAll(),
                    ]);
                    snap = {
                        at: now,
                        vendors: (vendorsRes.success && vendorsRes.data) || vendors,
                        menus: (menusRes.success && menusRes.data) || [],
                        reviews: (reviewsRes.success && reviewsRes.data) || [],
                        splits: (splitsRes.success && splitsRes.data) || [],
                    };
                    cacheRef.current = snap;
                }

                let closest: { name: string; distance: string }[] | undefined;
                if (userCoords && locationMap.size > 0 && snap.vendors.length) {
                    const distances = calculateVendorDistances(snap.vendors, locationMap, userCoords.latitude, userCoords.longitude);
                    closest = [...snap.vendors]
                        .map(v => ({ name: v.name, distance: distances.get(v.id) ?? Infinity }))
                        .filter(v => v.distance < Infinity)
                        .sort((a, b) => a.distance - b.distance)
                        .slice(0, 6)
                        .map(v => ({ name: v.name, distance: formatDistance(v.distance) }));
                }

                context = buildChatContext({
                    question: userMsg,
                    vendors: snap.vendors,
                    menus: snap.menus,
                    reviews: snap.reviews,
                    splits: snap.splits,
                    locationLabel: selectedLabel,
                    closest,
                });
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
