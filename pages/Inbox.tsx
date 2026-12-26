import React, { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/mockDatabase';
import { Message, Conversation, Vendor, MealSplit } from '../types';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft, Send } from 'lucide-react';
import ConfirmationModal from '../components/ConfirmationModal';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { supabase } from '../services/supabase';
import { ChatSkeletons, MessageSkeletons } from '../components/ui/LoadingSpinner';
import VerifiedBadge from '../components/VerifiedBadge';
import { usePageMeta } from '../hooks/usePageMeta';
import { useInbox } from '../hooks/useUnread';
import { useVendors } from '../hooks/useVendors';
import { clock, nearDay } from '../utils/format';
import { notify } from '../utils/notify';

// ==========================================
// SQL REQUIREMENTS FOR REALTIME CHAT
// ==========================================
// Run these commands in your Supabase SQL Editor:
//
// 1. Enable Realtime:
//    alter publication supabase_realtime add table messages;
//    alter publication supabase_realtime add table conversations;
//
// 2. RLS Policies (Ensure users can only see their own data):
//    create policy "Users can view their own conversations"
//    on conversations for select
//    using (auth.uid()::text = any(participants));
//
//    create policy "Users can view messages in their conversations"
//    on messages for select
//    using (
//      exists (
//        select 1 from conversations
//        where id = messages.conversation_id
//        and auth.uid()::text = any(participants)
//      )
//    );
// ==========================================

/** Mentions are stored as @[Name](id:…) and #[Dish](split:…). Show just the name in previews. */
const plain = (text: string) => text.replace(/([@#])\[(.*?)\]\((?:id|split):.*?\)/g, '$1$2');

const Pic: React.FC<{ url?: string; initial: string }> = ({ url, initial }) => {
    const [broken, setBroken] = useState(false);
    return url && !broken
        ? <img className="pic" src={url} alt="" width={44} height={44} onError={() => setBroken(true)} />
        : <span className="pic" aria-hidden="true">{initial}</span>;
};

const NO_CHATS: Conversation[] = [];
const NO_STALLS: Vendor[] = [];

const Inbox: React.FC = () => {
    usePageMeta({
        title: 'Inbox — Food-Hunt',
        description: 'Chat with fellow students about meal splits and food discoveries.',
        canonicalPath: '/inbox',
        noIndex: true,
    });
    const { user, isEmailVerified } = useAuth();
    const { permissionStatus, requestPermission } = usePushNotifications();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const location = useLocation();

    // -- State --
    // Shared with the unread badge, so the list is usually here before this page opens
    const { data: conversations = NO_CHATS, isPending: loading, isError, refetch } = useInbox();
    const [activeChatId, setActiveChatId] = useState<string | null>(null);
    const [activeMessages, setActiveMessages] = useState<Message[]>([]);
    // Which chat those messages belong to. Until it matches the open one, that chat is still loading.
    const [loadedChat, setLoadedChat] = useState<string | null>(null);
    const openChat = useRef<string | null>(null);
    openChat.current = activeChatId;
    const [inputText, setInputText] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [fetchedUsers, setFetchedUsers] = useState<Record<string, { name: string, email: string }>>({});
    const [verifiedUsers, setVerifiedUsers] = useState<Set<string>>(new Set());

    // Selection Mode
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedChats, setSelectedChats] = useState<Set<string>>(new Set());

    // Modals
    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        action: () => void;
        isDestructive?: boolean;
    }>({
        isOpen: false,
        title: '',
        message: '',
        action: () => { },
        isDestructive: false
    });

    // Mentions & Scroll
    const { data: vendors = NO_STALLS } = useVendors();
    const [mentionQuery, setMentionQuery] = useState<string | null>(null);
    const [mentionCursorPos, setMentionCursorPos] = useState<number | null>(null);
    const [showScrollBottom, setShowScrollBottom] = useState(false);

    // Split Mentions
    const [activeSplits, setActiveSplits] = useState<MealSplit[]>([]);
    const [splitMentionQuery, setSplitMentionQuery] = useState<string | null>(null);
    const [splitMentionCursorPos, setSplitMentionCursorPos] = useState<number | null>(null);

    // Refs
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const lastMessageRef = useRef<string | null>(null);
    const splitsLoadedRef = useRef(false);

    // ------------------------------------------------------------------
    // 1. Initial Load & Setup
    // ------------------------------------------------------------------
    useEffect(() => {
        if (!user) {
            navigate('/login');
            return;
        }

        // Handle URL Params for direct linking
        const params = new URLSearchParams(location.search);
        const targetUserId = params.get('userId');
        const targetUserName = params.get('userName');
        const targetUserEmail = params.get('userEmail');

        if (targetUserId) {
            const newConvId = [user.id, targetUserId].sort().join('_');
            setActiveChatId(newConvId);

            // Set fetched user info for display
            const displayName = targetUserName || (targetUserId === 'foodhunt101lpu@gmail.com' ? 'Food-Hunt Team' : 'User');
            const displayEmail = targetUserEmail || targetUserId;

            setFetchedUsers(prev => ({
                ...prev,
                [targetUserId]: {
                    name: displayName,
                    email: displayEmail
                }
            }));
        }
    }, [user, navigate, location.search]);

    /** The other person in a chat, from its participant list */
    const otherIn = (c: Conversation) => (c.participants || []).find(id => id !== user?.id) || '';

    // A chat opened from search or a ?userId= link may be with someone not in the list yet,
    // so check their badge too
    const badgeChecked = useRef(new Set<string>());
    useEffect(() => {
        if (!activeChatId || !user) return;
        const other = getOtherUserId(activeChatId);
        if (!other || verifiedUsers.has(other) || badgeChecked.current.has(other)) return;
        badgeChecked.current.add(other);
        supabase.from('users').select('id').eq('id', other).eq('is_verified', true).maybeSingle()
            .then(({ data }) => { if (data) setVerifiedUsers(prev => new Set(prev).add(other)); });
    }, [activeChatId, user, conversations]);

    /** Load the list again, for the badge in the menu too */
    const fetchInbox = () => queryClient.invalidateQueries({ queryKey: ['inbox'] });

    // Badges for everyone in the list. They can arrive after the chats themselves.
    const people = conversations.map(c => otherIn(c)).filter(Boolean).sort().join();
    useEffect(() => {
        if (!people) return;
        supabase.from('users').select('id').in('id', people.split(',')).eq('is_verified', true)
            .then(({ data }) => { if (data) setVerifiedUsers(new Set(data.map((u: any) => u.id))); });
    }, [people]);

    // ------------------------------------------------------------------
    // 2. Realtime Inbox Updates (e.g. New Conversation initiated by someone else)
    // ------------------------------------------------------------------
    useEffect(() => {
        if (!user) return;

        const channel = supabase.channel('inbox_updates')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'conversations'
                },
                () => {
                    // Refetch inbox list when table changes
                    // Ideally filter by participant participation, but generic refresh is safer for MVP
                    fetchInbox();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user?.id]);

    // ------------------------------------------------------------------
    // 3. Realtime Messages for ACTIVE Chat (FIXED LOGIC)
    // ------------------------------------------------------------------
    const fetchChatMessages = React.useCallback(async (convId: string) => {
        const res = await api.messages.getChat(convId, user?.id);
        if (openChat.current !== convId) return; // they've moved to another chat since
        if (res.success && res.data) setActiveMessages(res.data);
        else notify.bad('These messages couldn’t be loaded. Check your connection and try again.');
        setLoadedChat(convId);
    }, [user?.id]);

    useEffect(() => {
        if (!activeChatId || !user) return;

        // 1. Show what we had last time at once, then get the latest
        const saved = queryClient.getQueryData<Message[]>(['chat', user.id, activeChatId]);
        setActiveMessages(saved || []);
        setLoadedChat(saved ? activeChatId : null);
        fetchChatMessages(activeChatId);

        // 2. Mark it read, then refresh the badge in the menu. Nothing to save if it's read already.
        const conv = conversations.find(c => c.id === activeChatId);
        const last = conv?.last_message;
        const isRead = conv && !conv.unread_counts?.[user.id] && (!last || last.is_read || last.sender_id === user.id);
        if (!isRead) api.messages.markAsRead(activeChatId, user.id).then(fetchInbox);

        // 3. Subscribe
        // Use a unique channel name per active chat to avoid mixing listeners!
        const channelName = `room:${activeChatId}`;

        const channel = supabase.channel(channelName)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'messages',
                    filter: `conversation_id=eq.${activeChatId}`
                },
                (payload) => {
                    const newMsg = payload.new as Message;
                    // A join request needs its Accept and Decline buttons, which come with a full load
                    if (newMsg.request_id) { fetchChatMessages(activeChatId); return; }

                    setActiveMessages((prevMessages) => {
                        // If this is my own message arriving via Realtime, replace any temp (optimistic) messages
                        if (newMsg.sender_id === user.id) {
                            const withoutTemp = prevMessages.filter(m => !m.id.startsWith('temp-'));
                            if (withoutTemp.some(m => m.id === newMsg.id)) return withoutTemp;
                            return [...withoutTemp, newMsg];
                        }
                        // For other people's messages, just dedup and append
                        if (prevMessages.some(m => m.id === newMsg.id)) return prevMessages;
                        return [...prevMessages, newMsg];
                    });

                    // Mark as read if not my own message
                    if (newMsg.sender_id !== user.id) {
                        api.messages.markAsRead(activeChatId, user.id);
                    }
                }
            )
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    // Connected
                }
            });

        // 4. Cleanup (Critical!)
        return () => {
            supabase.removeChannel(channel);
        };

    }, [activeChatId, user?.id, fetchChatMessages]);

    // Keep this chat for the next time it's opened
    useEffect(() => {
        if (!user || !loadedChat || loadedChat !== activeChatId) return;
        queryClient.setQueryData(['chat', user.id, loadedChat], activeMessages.filter(m => !m.id.startsWith('temp-')));
    }, [activeMessages, loadedChat, activeChatId, user?.id]);


    // ------------------------------------------------------------------
    // 4. Auto-Scroll Logic
    // ------------------------------------------------------------------
    useEffect(() => {
        if (activeMessages.length > 0) {
            const lastMsg = activeMessages[activeMessages.length - 1];
            if (lastMessageRef.current !== lastMsg.id) {
                lastMessageRef.current = lastMsg.id;
                scrollToBottom();
            }
        }
    }, [activeMessages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    const handleScroll = () => {
        if (scrollContainerRef.current) {
            const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
            const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
            setShowScrollBottom(!isNearBottom);
        }
    };

    // ------------------------------------------------------------------
    // 5. Actions (Send, Search, Select)
    // ------------------------------------------------------------------
    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !activeChatId || !inputText.trim()) return;

        const textToSend = inputText.trim();
        setInputText(''); // Clear immediately to prevent duplicates

        const otherId = getOtherUserId(activeChatId);

        // Optimistic update: show message instantly in the UI
        const optimisticMsg: Message = {
            id: `temp-${Date.now()}`,
            sender_id: user.id,
            receiver_id: otherId,
            content: textToSend,
            is_read: false,
            created_at: new Date().toISOString(),
        };
        setActiveMessages(prev => [...prev, optimisticMsg]);

        const res = await api.messages.send(user.id, otherId, textToSend);

        if (res.success) {
            // Replace optimistic message with real one (realtime sub dedup handles this)
            fetchInbox(); // Update timestamp in sidebar
        } else {
            // Remove optimistic message on failure
            setActiveMessages(prev => prev.filter(m => m.id !== optimisticMsg.id));
            notify.bad('Failed to send message. Please try again.');
            setInputText(textToSend); // Restore if failed
        }
    };

    const handleSearchKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && searchQuery.trim()) {
            e.preventDefault();
            // @ts-ignore
            const res = await api.users.search(searchQuery.trim());
            if (res.success && res.data) {
                const targetUser = res.data;
                const newConvId = [user?.id, targetUser.id].sort().join('_');
                setActiveChatId(newConvId);
                setSearchQuery('');
                setFetchedUsers(prev => ({
                    ...prev,
                    [targetUser.id]: { name: targetUser.name, email: targetUser.email }
                }));
            } else {
                notify.bad('User not found. Please check the email or ID.');
            }
        }
    };

    // --- Helpers ---
    const getOtherUserId = (convId: string) => {
        if (!user) return '';
        const conv = conversations.find(c => c.id === convId);
        if (conv) return otherIn(conv);
        // A chat that hasn't started yet only has its ID, made from both user IDs
        const parts = convId.split('_');
        return parts.find(id => id !== user.id) || parts[0];
    };

    const getConversationInfo = (conv: Conversation) => {
        const otherId = getOtherUserId(conv.id);
        const details = conv.participant_details?.[otherId] || { name: 'Unknown', email: otherId };

        // Admin overrides
        if (otherId === 'admin' || otherId === 'foodhunt101lpu@gmail.com') {
            return { name: 'Food-Hunt Team', email: 'admin', initial: 'F', id: otherId };
        }

        // Check seeded users from search
        if (fetchedUsers[otherId]) {
            return {
                name: fetchedUsers[otherId].name,
                email: fetchedUsers[otherId].email,
                initial: fetchedUsers[otherId].name[0],
                id: otherId
            };
        }

        return {
            name: details.name || 'Unknown',
            email: details.email || '',
            initial: (details.name || '?')[0]?.toUpperCase() || '?',
            avatar: details.pfp_url || details.avatar,
            id: otherId
        };
    };

    const renderMessageContent = (content: string) => {
        // Parser for @[Name](id:ID) vendor mentions and #[Name](split:ID) split mentions
        const parts: (string | React.ReactNode)[] = [];
        const regex = /(@\[(.*?)\]\(id:(.*?)\))|(#\[(.*?)\]\(split:(.*?)\))/g;
        let lastIndex = 0;
        let match;

        while ((match = regex.exec(content)) !== null) {
            if (match.index > lastIndex) {
                parts.push(content.substring(lastIndex, match.index));
            }
            if (match[1]) {
                // Vendor mention
                parts.push(
                    <Link
                        key={`v-${match.index}`}
                        to={`/vendors/${match[3]}`}
                    >
                        @{match[2]}
                    </Link>
                );
            } else if (match[4]) {
                // Split mention — link with search param for the split code
                const splitId = match[6] || '';
                const splitCode = splitId.slice(-6).toUpperCase();
                parts.push(
                    <Link
                        key={`s-${match.index}`}
                        to={`/splits?search=${splitCode}`}
                    >
                        #{match[5]}
                    </Link>
                );
            }
            lastIndex = regex.lastIndex;
        }
        if (lastIndex < content.length) {
            parts.push(content.substring(lastIndex));
        }
        return parts.length > 0 ? parts : content;
    };

    // --- Mentions Logic ---
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setInputText(val);

        const selectionStart = e.target.selectionStart || 0;
        const textBefore = val.slice(0, selectionStart);

        // Detect @ vendor mentions
        const atIndex = textBefore.lastIndexOf('@');
        if (atIndex !== -1 && (atIndex === 0 || textBefore[atIndex - 1] === ' ')) {
            const query = textBefore.slice(atIndex + 1);
            setMentionQuery(query);
            setMentionCursorPos(atIndex);
        } else {
            setMentionQuery(null);
            setMentionCursorPos(null);
        }

        // Detect # split mentions (lazy-load splits on first use)
        const hashIndex = textBefore.lastIndexOf('#');
        if (hashIndex !== -1 && (hashIndex === 0 || textBefore[hashIndex - 1] === ' ')) {
            const query = textBefore.slice(hashIndex + 1);
            setSplitMentionQuery(query);
            setSplitMentionCursorPos(hashIndex);
            if (!splitsLoadedRef.current) {
                splitsLoadedRef.current = true;
                loadActiveSplits();
            }
        } else {
            setSplitMentionQuery(null);
            setSplitMentionCursorPos(null);
        }
    };

    const insertMention = (vendor: Vendor) => {
        if (mentionCursorPos === null || !inputRef.current) return;
        const before = inputText.slice(0, mentionCursorPos);
        const after = inputText.slice(inputRef.current.selectionStart || inputText.length);
        const newText = `${before}@[${vendor.name}](id:${vendor.id}) ${after}`;
        setInputText(newText);
        setMentionQuery(null);
        setMentionCursorPos(null);
        inputRef.current.focus();
    };

    const insertSplitMention = (split: MealSplit) => {
        if (splitMentionCursorPos === null || !inputRef.current) return;
        const before = inputText.slice(0, splitMentionCursorPos);
        const after = inputText.slice(inputRef.current.selectionStart || inputText.length);
        const label = `${split.dish_name} @ ${split.vendor_name}`;
        const newText = `${before}#[${label}](split:${split.id}) ${after}`;
        setInputText(newText);
        setSplitMentionQuery(null);
        setSplitMentionCursorPos(null);
        inputRef.current.focus();
    };

    const loadActiveSplits = async () => {
        const res = await api.splits.getAll();
        if (res.success && res.data) {
            setActiveSplits(res.data.filter(s => !s.is_closed && (s.participants_count || 0) < s.people_needed && !(s.split_time && new Date(s.split_time) < new Date())));
        }
    };

    const filteredVendors = mentionQuery
        ? vendors.filter(v => v.name.toLowerCase().includes(mentionQuery.toLowerCase())).slice(0, 5)
        : [];

    const filteredSplits = splitMentionQuery !== null
        ? activeSplits.filter(s => {
            const q = splitMentionQuery.toLowerCase();
            return s.dish_name.toLowerCase().includes(q) ||
                   s.vendor_name?.toLowerCase().includes(q) ||
                   s.id.slice(-6).toLowerCase().includes(q);
        }).slice(0, 5)
        : [];

    // --- Selection & Deletion ---
    const toggleSelectionMode = () => {
        setIsSelectionMode(!isSelectionMode);
        setSelectedChats(new Set());
    };

    const toggleChatSelection = (convId: string) => {
        const newSet = new Set(selectedChats);
        if (newSet.has(convId)) newSet.delete(convId);
        else newSet.add(convId);
        setSelectedChats(newSet);
    };

    const performDelete = async (ids: Set<string>) => {
        if (!user) return;
        for (const convId of ids) {
            const res = await api.messages.deleteConversation(convId);
            if (!res.success) notify.bad(res.message);
        }
        setIsSelectionMode(false);
        setSelectedChats(new Set());
        ids.forEach(id => queryClient.removeQueries({ queryKey: ['chat', user.id, id] }));
        fetchInbox();
        if (activeChatId && ids.has(activeChatId)) setActiveChatId(null);
    };

    const performClearInbox = async () => {
        if (!user) return;
        await api.messages.clearAll(user.id);
        queryClient.removeQueries({ queryKey: ['chat', user.id] });
        fetchInbox();
        setActiveChatId(null);
    };

    const askToDelete = (ids: Set<string>, message: string) => setConfirmModal({
        isOpen: true,
        title: ids.size === 1 ? 'Delete this chat?' : `Delete ${ids.size} chats?`,
        message,
        action: () => performDelete(ids),
        isDestructive: true
    });

    const answerRequest = async (msg: Message, status: 'accepted' | 'rejected') => {
        try {
            const res = await api.splits.respondToRequest(msg.request_id!, status);
            if (!res.success) { notify.bad(res.message); return; }
            if (status === 'accepted') {
                notify.ok('They’re in your split.');
                fetchChatMessages(activeChatId!);
            } else {
                notify.ok('Request declined. The chat was removed.');
                queryClient.removeQueries({ queryKey: ['chat', user!.id, activeChatId] });
                setActiveChatId(null);
                setActiveMessages([]);
            }
            fetchInbox();
        } catch (err: any) {
            notify.bad(err.message);
        }
    };

    // --- Render ---
    const activeConversation = conversations.find(c => c.id === activeChatId);
    let displayInfo = activeConversation ? getConversationInfo(activeConversation) : null;

    // Fallback display info for fresh chats
    if (!displayInfo && activeChatId) {
        const otherId = getOtherUserId(activeChatId);
        if (fetchedUsers[otherId]) {
            displayInfo = {
                name: fetchedUsers[otherId].name,
                email: fetchedUsers[otherId].email,
                initial: fetchedUsers[otherId].name[0],
                id: otherId
            } as any;
        } else if (otherId) {
            displayInfo = { name: 'User', email: otherId, initial: 'U', id: otherId } as any;
        }
    }

    const info = displayInfo as { name: string; email: string; initial: string; avatar?: string; id: string } | null;

    return (
        <div className="chat" data-open={!!activeChatId}>
            <div className="people">
                <header>
                    {isSelectionMode ? (
                        <div className="row">
                            <h1 className="small">{selectedChats.size} selected</h1>
                            <span>
                                {selectedChats.size > 0 && <><button className="plain" onClick={() => askToDelete(selectedChats, 'They’re deleted for both of you. You can’t undo it.')}>Delete</button>{' '}</>}
                                <button className="plain" onClick={toggleSelectionMode}>Cancel</button>
                            </span>
                        </div>
                    ) : (
                        <div className="row">
                            <h1 className="mid">Inbox</h1>
                            {conversations.length > 0 && (
                                <span>
                                    <button className="plain" onClick={toggleSelectionMode}>Select</button>{' '}
                                    <button className="plain" onClick={() => setConfirmModal({
                                        isOpen: true,
                                        title: 'Clear your whole inbox?',
                                        message: 'Every chat is deleted, for the other person too. You can’t undo it.',
                                        action: performClearInbox,
                                        isDestructive: true
                                    })}>Clear all</button>
                                </span>
                            )}
                        </div>
                    )}
                    {permissionStatus === 'default' && (
                        <p className="nudge">Get a ping when a message arrives. <button onClick={requestPermission}>Turn on notifications</button></p>
                    )}
                    <div className="field">
                        <label htmlFor="who">Find someone by email or ID</label>
                        <input id="who" type="search" autoComplete="off" placeholder="Type it, then press Enter" value={searchQuery} disabled={isSelectionMode}
                            onChange={e => setSearchQuery(e.target.value)} onKeyDown={handleSearchKeyDown} />
                    </div>
                </header>

                {conversations.map(conv => {
                    const person = getConversationInfo(conv) as { name: string; initial: string; avatar?: string; id: string };
                    const unread = conv.unread_counts?.[user?.id || ''] || 0;
                    return (
                        <button
                            key={conv.id}
                            className="who pics"
                            aria-current={isSelectionMode ? undefined : activeChatId === conv.id}
                            aria-pressed={isSelectionMode ? selectedChats.has(conv.id) : undefined}
                            onClick={() => {
                                if (isSelectionMode) toggleChatSelection(conv.id);
                                else setActiveChatId(conv.id);
                            }}
                        >
                            {isSelectionMode ? <input type="checkbox" readOnly tabIndex={-1} aria-hidden="true" checked={selectedChats.has(conv.id)} style={{ pointerEvents: 'none', alignSelf: 'center' }} /> : <Pic url={person.avatar} initial={person.initial} />}
                            <span style={{ minWidth: 0 }}>
                                <b className="named"><span className="cut">{person.name}</span>{verifiedUsers.has(person.id) && <VerifiedBadge />}</b>
                                <small className="cut" style={{ display: 'block' }}>{conv.last_message?.content ? plain(conv.last_message.content) : 'No messages yet'}</small>
                            </span>
                            {unread > 0 && activeChatId !== conv.id
                                ? <em>{unread}<span className="vh"> unread</span></em>
                                : <span className="when">{conv.last_message ? (nearDay(conv.last_message.created_at) === 'Today' ? clock(conv.last_message.created_at) : new Date(conv.last_message.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) : ''}</span>}
                        </button>
                    );
                })}
                {loading && <><p className="vh" role="status">Opening your inbox…</p><ChatSkeletons /></>}
                {isError && !conversations.length && <p className="soft" style={{ padding: '8px 20px' }}>Your chats couldn’t be loaded. <button className="plain" onClick={() => refetch()}>Try again</button></p>}
                {!loading && !isError && conversations.length === 0 && <p className="soft" style={{ padding: '8px 20px' }}>No chats yet. Join a split to start one.</p>}
            </div>

            <section className="thread" aria-label="Conversation">
                {activeChatId ? (
                    <>
                        <header>
                            <button className="iconbtn backbtn" onClick={() => setActiveChatId(null)} aria-label="Back to all chats"><ChevronLeft /></button>
                            <Pic key={info?.id} url={info?.avatar} initial={info?.initial || '?'} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <h2 className="small named"><Link className="cut" to={`/profile/${info?.id}`}>{info?.name}</Link>{info && verifiedUsers.has(info.id) && <VerifiedBadge />}</h2>
                            </div>
                            {activeConversation && <button className="plain" onClick={() => askToDelete(new Set([activeChatId]), 'It’s deleted for both of you. You can’t undo it.')}>Delete chat</button>}
                        </header>

                        <div className="msgs" onScroll={handleScroll} ref={scrollContainerRef} aria-live="polite">
                            {loadedChat !== activeChatId && <><p className="vh">Loading messages…</p><MessageSkeletons /></>}
                            {loadedChat === activeChatId && activeMessages.map((msg, idx) => {
                                const isMe = msg.sender_id === user?.id;
                                const newDay = idx === 0 || new Date(msg.created_at).toDateString() !== new Date(activeMessages[idx - 1].created_at).toDateString();
                                const pending = msg.request_id && !isMe && msg.request_status === 'pending';
                                const expired = !!msg.split_time && new Date(msg.split_time) < new Date();
                                return (
                                    <React.Fragment key={msg.id}>
                                        {newDay && <p className="day">{new Date(msg.created_at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
                                        {pending && !expired ? (
                                            <div className="ask">
                                                <p>{renderMessageContent(msg.content.trim())}</p>
                                                <div className="chips">
                                                    <button onClick={() => answerRequest(msg, 'accepted')}>Accept</button>
                                                    <button onClick={() => answerRequest(msg, 'rejected')}>Decline</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className={`msg ${isMe ? 'me' : ''}`}>
                                                <span style={{ whiteSpace: 'pre-wrap' }}>{renderMessageContent(msg.content.trim())}</span>
                                                <time dateTime={msg.created_at}>{clock(msg.created_at)}{pending && expired ? '. This split has passed.' : ''}</time>
                                            </div>
                                        )}
                                    </React.Fragment>
                                );
                            })}
                            <div ref={messagesEndRef} />
                        </div>
                        {showScrollBottom && <button className="iconbtn todown" onClick={scrollToBottom} aria-label="Go to the newest message"><ChevronDown /></button>}

                        <div>
                            <div className="chips at">
                                {mentionQuery && filteredVendors.map(v => <button key={v.id} type="button" onClick={() => insertMention(v)}>@{v.name}</button>)}
                                {splitMentionQuery !== null && filteredSplits.map(x => <button key={x.id} type="button" onClick={() => insertSplitMention(x)}>#{x.dish_name}, {x.vendor_name}</button>)}
                            </div>
                            <form className="send" onSubmit={handleSendMessage}>
                                <label className="vh" htmlFor="message">Message {info?.name}. Type @ to mention a stall or # to mention a split.</label>
                                <input id="message" className="box" ref={inputRef} autoComplete="off" value={inputText} onChange={handleInputChange} disabled={!isEmailVerified}
                                    placeholder={isEmailVerified ? 'Message, @stall or #split' : 'Verify your email to send messages'} />
                                <button className="btn" aria-label="Send" disabled={!inputText.trim() || !isEmailVerified}><Send /></button>
                            </form>
                        </div>
                    </>
                ) : (
                    <div className="empty" style={{ padding: 40, alignContent: 'center' }}><h2 className="mid">Pick a chat</h2><p>Your messages show up here.</p></div>
                )}
            </section>

            <ConfirmationModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
                onConfirm={confirmModal.action}
                title={confirmModal.title}
                message={confirmModal.message}
                confirmText="Delete"
                isDestructive={confirmModal.isDestructive}
            />
        </div>
    );
};

export default Inbox;
