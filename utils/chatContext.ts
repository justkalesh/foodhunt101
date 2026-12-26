import { MealSplit, MenuItem, Review, Vendor } from '../types';
import { place } from './format';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'what', 'where', 'which', 'when', 'who',
  'how', 'can', 'get', 'eat', 'food', 'have', 'want', 'some', 'any', 'from', 'near',
  'are', 'there', 'good', 'best', 'tell', 'show', 'list', 'give', 'find', 'about',
  'under', 'below', 'less', 'than', 'around', 'rupees', 'meal', 'please', 'you',
]);

const MAX_ITEMS = 60;
const MAX_SPLITS = 8;
const MAX_REVIEWS = 8;
const MAX_CONTEXT_CHARS = 5500;

const WORDS: Record<string, string> = { low: 'Quiet', moderate: 'Steady', high: 'Busy', very_busy: 'Packed' };

const priceOf = (m: MenuItem) => {
  if (m.price > 0) return m.price;
  const sizes = [m.small_price, m.medium_price, m.large_price, m.xl_price].filter((n): n is number => n != null && n > 0);
  return sizes.length ? Math.min(...sizes) : 0;
};

/** Extract meaningful search terms + optional numeric budget from the student's question. */
function parseQuestion(question: string) {
  const lower = question.toLowerCase();
  const budgetMatch = lower.match(/(?:₹|rs\.?|under|below|within|for|max|budget)?\s*(\d{2,4})(?:\s*(?:rs|rupees|inr))?/);
  const hasBudgetHint = /₹|rs\.?|under|below|within|budget|cheap|for\s+\d{2,4}/i.test(lower);
  const budget = budgetMatch && hasBudgetHint ? Number(budgetMatch[1]) : null;
  const terms = [...new Set(
    lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 2 && !/^\d+$/.test(w) && !STOP_WORDS.has(w))
  )];
  return { lower, budget, terms };
}

export interface ChatContextInput {
  question: string;
  vendors: Vendor[];
  menus: MenuItem[];
  reviews: Review[];
  splits: MealSplit[];
  locationLabel?: string;
  closest?: { name: string; distance: string }[];
}

/**
 * Builds a compact, token-efficient context string for FoodieBot (fits comfortably inside Groq free-tier TPM).
 * Always includes the short stall index + relevant/recommended menu items + open splits + recent reviews.
 */
export function buildChatContext({ question, vendors, menus, reviews, splits, locationLabel, closest }: ChatContextInput): string {
  const activeVendors = vendors.filter(v => v.is_active !== false);
  const byId = new Map(activeVendors.map(v => [v.id, v]));
  const { lower, budget, terms } = parseQuestion(question);

  const lines: string[] = [];

  // 1. Compact index of every active stall (~1 line total per stall)
  if (activeVendors.length) {
    lines.push('Stalls:');
    for (const v of activeVendors) {
      const busy = v.is_accepting_orders === false ? 'Closed' : (WORDS[v.traffic_level || ''] || (v.rush_level === 'low' ? 'Quiet' : v.rush_level === 'high' ? 'Busy' : 'Steady'));
      const rating = v.rating_count ? `${Number(v.rating_avg || 0).toFixed(1)}★` : '';
      const bits = [place(v.location), v.cuisine, v.avg_price_per_meal ? `₹${v.avg_price_per_meal}` : '', rating, busy].filter(Boolean);
      const rec = v.recommended_item_name ? ` (pick: ${v.recommended_item_name})` : '';
      lines.push(`- ${v.name}: ${bits.join(', ')}${rec}`);
    }
  }

  // 2. User location hint (if selected)
  if (closest?.length) {
    lines.push(`Near ${locationLabel || 'user'}: ${closest.slice(0, 6).map(c => `${c.name} (${c.distance})`).join(', ')}`);
  }

  // 3. Score & pick the most relevant menu items instead of dumping 1,000+ UUID rows
  const wantsCheap = /cheap|budget|low|under|below|affordable/i.test(lower);
  const scored = menus
    .filter(m => m.is_active !== false && byId.has(m.vendor_id))
    .map(m => {
      const v = byId.get(m.vendor_id)!;
      const p = priceOf(m);
      const hay = `${m.name} ${m.category || ''} ${v.name} ${v.cuisine}`.toLowerCase();
      let score = 0;
      if (lower.includes(v.name.toLowerCase())) score += 8;
      for (const t of terms) {
        if (m.name.toLowerCase().includes(t)) score += 4;
        else if (hay.includes(t)) score += 2;
      }
      if (budget && p > 0 && p <= budget) score += 3;
      if (m.is_recommended) score += 1;
      if (wantsCheap && p > 0 && p <= 80) score += 1;
      return { m, v, p, score };
    });

  const matched = scored.filter(x => x.score >= 2).sort((a, b) => b.score - a.score || (a.p || 999) - (b.p || 999));
  const chosen = matched.length >= 6
    ? matched.slice(0, MAX_ITEMS)
    : [...matched, ...scored.filter(x => x.score < 2).sort((a, b) => Number(!!b.m.is_recommended) - Number(!!a.m.is_recommended) || (a.p || 999) - (b.p || 999))].slice(0, MAX_ITEMS);

  if (chosen.length) {
    const grouped = new Map<string, string[]>();
    for (const { m, v, p } of chosen) {
      const list = grouped.get(v.name) || [];
      list.push(`${m.name}${p > 0 ? ` ₹${p}` : ''}${m.is_recommended ? '*' : ''}`);
      grouped.set(v.name, list);
    }
    lines.push('Menus (*=pick):');
    for (const [name, items] of grouped) {
      lines.push(`- ${name}: ${items.join(', ')}`);
    }
  }

  // 4. Open, non-expired splits
  const now = Date.now();
  const openSplits = splits
    .filter(s => !s.is_closed && (!s.split_time || new Date(s.split_time).getTime() > now))
    .filter(s => (s.participants_count ?? (s.participants?.length || 0)) < s.people_needed) // full ones stay open for their members
    .slice(0, MAX_SPLITS);
  if (openSplits.length) {
    lines.push('Open splits:');
    for (const s of openSplits) {
      const left = Math.max(0, s.people_needed - (s.participants_count ?? (s.participants?.length || 0)));
      lines.push(`- ${s.dish_name} at ${s.vendor_name} (${left} spot${left === 1 ? '' : 's'} left, ₹${Math.round(s.total_price / s.people_needed)} each)`);
    }
  }

  // 5. Recent / matching reviews
  const recentReviews = reviews
    .filter(r => byId.has(r.vendor_id))
    .sort((a, b) => {
      const aName = byId.get(a.vendor_id)!.name.toLowerCase();
      const bName = byId.get(b.vendor_id)!.name.toLowerCase();
      return Number(lower.includes(bName)) - Number(lower.includes(aName));
    })
    .slice(0, MAX_REVIEWS);
  if (recentReviews.length) {
    lines.push('Reviews:');
    for (const r of recentReviews) {
      const vName = byId.get(r.vendor_id)!.name;
      lines.push(`- ${vName} (${r.rating}/5): ${r.review_text.replace(/\s+/g, ' ').slice(0, 80)}`);
    }
  }

  return lines.join('\n').slice(0, MAX_CONTEXT_CHARS);
}
