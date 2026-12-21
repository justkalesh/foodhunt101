import { describe, expect, it } from 'vitest';
import { buildChatContext } from '../utils/chatContext';
import type { MealSplit, MenuItem, Review, Vendor } from '../types';

const makeVendor = (i: number, name: string, avg: number): Vendor => ({
  id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
  name, description: '', location: 'CC', cuisine: 'North', origin_tag: 'North', rush_level: 'low',
  logo_url: '', menu_image_urls: [], contact_number: '', lowest_item_price: 20, avg_price_per_meal: avg,
  popularity_score: 50, is_active: true, created_at: '',
});

describe('buildChatContext', () => {
  it('stays compact with no UUIDs even with many stalls and dishes', () => {
    const vendors = Array.from({ length: 40 }, (_, i) => makeVendor(i, `Stall ${i}`, 60 + i));
    vendors[0].name = 'Oven Express';
    const menus: MenuItem[] = Array.from({ length: 500 }, (_, i) => ({
      id: `item-${i}`, vendor_id: vendors[i % 40].id, name: i === 40 ? 'Malai Chaap' : `Dish ${i}`,
      price: 40 + (i % 100), is_active: true, is_recommended: i < 10,
    }));
    const reviews: Review[] = [{ id: 'r1', user_id: 'u1', vendor_id: vendors[0].id, rating: 5, review_text: 'Best chaap on campus', created_at: '' }];
    const splits: MealSplit[] = [
      { id: 's1', creator_id: 'u1', creator_name: 'A', vendor_id: vendors[0].id, vendor_name: 'Oven Express', dish_name: 'Malai Chaap', total_price: 200, people_needed: 2, participants_count: 1, time_note: '', split_time: new Date(Date.now() + 3600_000).toISOString(), is_closed: false, created_at: '' },
      { id: 's2', creator_id: 'u1', creator_name: 'A', vendor_id: vendors[0].id, vendor_name: 'Oven Express', dish_name: 'Old Split', total_price: 100, people_needed: 2, participants_count: 1, time_note: '', split_time: new Date(Date.now() - 3600_000).toISOString(), is_closed: false, created_at: '' },
    ];

    const out = buildChatContext({ question: 'Malai Chaap under ₹100 at Oven Express?', vendors, menus, reviews, splits });
    expect(out.length).toBeLessThan(5500);
    expect(out).not.toContain('00000000-0000-0000-0000-');
    expect(out).toContain('Malai Chaap');
    expect(out).toContain('Open splits:');
    expect(out).not.toContain('Old Split');
    expect(out).toContain('Best chaap on campus');
  });
});
