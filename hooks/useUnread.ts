import { useQuery } from '@tanstack/react-query';
import { api } from '../services/mockDatabase';
import { useAuth } from '../contexts/AuthContext';

/** Number of unread messages, for the badge beside Inbox. Checks again every minute. */
export const useUnread = (): number => {
  const { user } = useAuth();
  const { data = 0 } = useQuery({
    queryKey: ['unread', user?.id],
    queryFn: async () => {
      const res = await api.messages.getInbox(user!.id);
      if (!res.success || !res.data) throw new Error(res.message);
      return res.data.reduce((sum, c) => sum + (c.unread_counts?.[user!.id] || 0), 0);
    },
    enabled: !!user,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
  return user ? data : 0;
};
