/** Only web links, so a stored "javascript:" or similar link can never run in the app */
export const webUrl = (url?: string | null): string => (url && /^https?:\/\//i.test(url.trim()) ? url.trim() : '');

/** Text for a database "contains" search, with its wildcard characters (% _ \) made literal */
export const literalLike = (text: string): string => text.replace(/[\\%_]/g, c => `\\${c}`);
