import { useQuery } from '@tanstack/react-query';
import { api } from '../services/mockDatabase';
import { useAuth } from '../contexts/AuthContext';
import { Conversation } from '../types';

/**
 * The chat list. The unread badge and the inbox share it, so the list is usually
 * already here when someone opens their inbox. Checks again every minute.
 */
const inboxQuery = (userId?: string) => ({
  queryKey: ['inbox', userId],
  queryFn: async (): Promise<Conversation[]> => {
    const res = await api.messages.getInbox(userId!);
    if (!res.success || !res.data) throw new Error(res.message);
    return res.data;
  },
  enabled: !!userId,
  staleTime: 30 * 1000,
  refetchInterval: 60 * 1000,
});

export const useInbox = () => {
  const { user } = useAuth();
  return useQuery(inboxQuery(user?.id));
};

/** Number of unread messages, for the badge beside Inbox */
export const useUnread = (): number => {
  const { user } = useAuth();
  const { data = 0 } = useQuery({
    ...inboxQuery(user?.id),
    select: chats => chats.reduce((sum, c) => sum + (c.unread_counts?.[user!.id] || 0), 0),
  });
  return user ? data : 0;
};
