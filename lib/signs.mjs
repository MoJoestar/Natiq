// Sign data rules shared by the server. The recognizer in the browser (public/sign.js) is NOT changed.
export const STATIC = ['letter', 'number', 'still'];
export const TYPES = ['word', 'still', 'letter', 'number', 'command'];
const N = 12;
const even = (a, k) => a.length <= k ? a : Array.from({ length: k }, (_, i) => a[Math.floor(i * a.length / k)]);
export const langOf = name => String(name).startsWith('ar:') ? 'ar' : 'en';

// The "published" copy of a sign: exactly the clips the recognizer would pick anyway
// (same filter and same even spread as buildDB in sign.js), so recognition is identical but the download is smaller.
export function publish(type, clips) {
  const st = STATIC.includes(type);
  const valid = clips.filter(x => st ? x.length === 336 : (x.length === N * 88 || x.length === N * 112));
  return even(valid, st ? 70 : 40);
}

// returns an error code string, or null when the sign is fine
export function validateSign(d) {
  if (!d || typeof d !== 'object') return 'bad';
  if (typeof d.name !== 'string' || !d.name.trim() || d.name.length > 200 || /[\u0000-\u001f]/.test(d.name)) return 'bad_name';
  if (!TYPES.includes(d.type)) return 'bad_type';
  if (d.category != null && (typeof d.category !== 'string' || d.category.length > 60)) return 'bad_category';
  if (!Array.isArray(d.clips) || d.clips.length > 3000) return 'bad_clips';
  for (const c of d.clips) {
    if (!Array.isArray(c) || c.length > 2000) return 'bad_clips';
    for (const v of c) if (typeof v !== 'number' || !Number.isFinite(v)) return 'bad_clips';
  }
  return null;
}

// choose how many rows fit in one response (Vercel limits a response to 4.5 MB)
export function takeBySize(rows, maxBytes) {
  let sum = 0, n = 0;
  for (const r of rows) { if (n > 0 && sum + r.size > maxBytes) break; sum += r.size; n++; }
  return n;
}
