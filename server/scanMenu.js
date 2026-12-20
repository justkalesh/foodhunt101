// Admin menu scanner: reads a photographed menu with Gemini. One version for live and local.
import { GoogleGenerativeAI } from '@google/generative-ai';
import { caller, json, readJson, tooMany } from './http.js';

const MAX_IMAGE = 8_000_000; // base64 characters, about a 6 MB photo
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

/** "₹45.50", "Rs. 45", "45/-" or "1,200" → a number. Keeps decimals (45.50 used to become 4550). */
export const cleanPrice = val => {
  if (val === undefined || val === null || val === '') return undefined;
  const parsed = parseFloat(String(val).replace(/rs\.?|inr|₹|\$|\/-|,|\s/gi, ''));
  return isNaN(parsed) ? undefined : parsed;
};

export async function handleScanMenu(request, env, { db, model } = {}) {
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });
  const me = await caller(request, env, db);
  if (!me) return json(401, { error: 'Sign in again, then try once more.' });
  if (me.role !== 'admin') return json(403, { error: 'Only admins can scan menus.' });
  if (tooMany(`scan:${me.id}`, 30, 60 * 60_000)) return json(429, { error: 'That’s a lot of scans. Try again in an hour.' });

  const { body, tooBig } = await readJson(request, MAX_IMAGE + 1_000);
  if (tooBig) return json(413, { error: 'That photo is too large. Try a smaller one.' });
  const imageBase64 = String(body.imageBase64 || '');
  const mimeType = TYPES.includes(body.mimeType) ? body.mimeType : 'image/jpeg';
  if (!imageBase64) return json(400, { error: 'imageBase64 is required' });

  try {
    const apiKey = (env.GEMINI_API_KEY || '').trim();
    if (!apiKey && !model) return json(500, { error: 'Server configuration error: GEMINI_API_KEY missing.' });
    model ??= new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: 'gemini-flash-latest' });

        const systemPrompt = `Analyze this restaurant menu image. Extract all food items. Return ONLY a JSON array with objects.

For each item include:
- 'name': item name
- 'category': Use the SECTION HEADING visible on the menu (e.g., "CHAI", "SNACKS", "PIZZA", "BURGER", "COLD COFFEE"). Look for big/bold text that groups items together. If no heading visible above items, infer a logical category.
- 'price': default price (number only, no currency symbols)
- 'small_price': price for small size (only if menu shows S/M/L or Small/Regular/Large columns)
- 'medium_price': price for medium/regular size (only if menu shows size columns)
- 'large_price': price for large size (only if menu shows size columns)

IMPORTANT for categories:
- Look for SECTION HEADINGS like "CHAI", "SNACKS", "COLD COFFEE", "HOT COFFEE", "PASTA", "PIZZA", "BURGER", "FRENCH FRIES", "SANDWICH", "LASSI", "MAGGI", "MIX VEG ROLLS", "PANEER ROLLS", "CHINESE CUISINE", etc.
- These headings are usually in BIGGER/BOLDER font above a group of items
- Use the EXACT heading text as the category name
- Only infer a category if no visible heading exists for that section

Example output:
[{"name": "Adrak Chai", "category": "CHAI", "price": 0, "small_price": 20, "large_price": 50}]
[{"name": "Corn Chat", "category": "SNACKS", "price": 55}]
[{"name": "Black Cold Coffee", "category": "COLD COFFEE", "price": 50}]

Rules:
- Extract EVERY item visible
- Prices must be numbers only (strip ₹, Rs, $, /-)
- For size columns (S/M/L or Small/Regular/Large), map to small_price, medium_price, large_price
- If item has only one price, use 'price' field
- If no size variants, omit small_price, medium_price, large_price fields
- Return ONLY the JSON array, no markdown`;

    const result = await model.generateContent([systemPrompt, { inlineData: { data: imageBase64, mimeType } }]);
    const text = (await result.response).text().replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

    let menuItems;
    try { menuItems = JSON.parse(text); } catch {
      console.error('Failed to parse AI response as JSON:', text.slice(0, 500));
      return json(500, { error: 'Failed to parse menu items from image.' });
    }
    if (!Array.isArray(menuItems)) return json(500, { error: 'Invalid response format from AI.' });

    const items = menuItems.map(item => {
      const cleaned = { name: String(item.name || '').trim().slice(0, 150), category: String(item.category || 'Uncategorized').trim().slice(0, 60), price: cleanPrice(item.price) || 0 };
      for (const size of ['small_price', 'medium_price', 'large_price']) if (item[size] !== undefined) cleaned[size] = cleanPrice(item[size]);
      return cleaned;
    }).filter(item => item.name);

    return json(200, { success: true, items, count: items.length });
  } catch (error) {
    console.error('Menu scan error:', error);
    return json(500, { error: 'Failed to analyze menu image.' });
  }
}
