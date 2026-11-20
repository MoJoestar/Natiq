// Natiq language system. Loaded in <head> on every page, after lang/en.js and lang/ar.js.
// Default language is Arabic. The choice is saved in the browser and shared by all pages and windows.
// To add or change a text: edit the same key in lang/en.js and lang/ar.js. Nothing else.
(function () {
  const D = window.I18N = window.I18N || {};
  let lang = 'ar';
  try { lang = localStorage.getItem('lang') === 'en' ? 'en' : 'ar'; } catch (e) {}
  const de = document.documentElement;
  de.lang = lang;
  de.dir = lang === 'ar' ? 'rtl' : 'ltr';

  const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s;
  function t(key, vars) {
    let s = D[lang] && D[lang].ui[key];
    if (s == null) { s = D.en.ui[key]; if (s != null) console.warn('[i18n] missing ' + lang + ' text for', key); }
    if (s == null) { console.warn('[i18n] unknown key', key); return key; }
    return fill(s, vars);
  }

  // Signs: English signs keep their plain name (so old data and old backups keep working).
  // Arabic signs are stored under the name "ar:<name>". These helpers hide that detail.
  const signLang = k => (String(k).startsWith('ar:') ? 'ar' : 'en');
  const signName = k => String(k).replace(/^ar:/, '');
  const signKey = (name, lg) => (lg === 'ar' ? 'ar:' + name : name);

  // Arabic matching helper: ignores alef/hamza forms, ya/alef-maqsura and diacritics, so suggestions still match
  const norm = s => lang === 'ar'
    ? String(s).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    : String(s).toLowerCase();

  function apply(root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
    root.querySelectorAll('[data-i18n-html]').forEach(e => { e.innerHTML = t(e.dataset.i18nHtml); });
    root.querySelectorAll('[data-i18n-ph]').forEach(e => { e.placeholder = t(e.dataset.i18nPh); });
    root.querySelectorAll('[data-i18n-title]').forEach(e => { e.title = t(e.dataset.i18nTitle); });
    root.querySelectorAll('[data-i18n-content]').forEach(e => { e.setAttribute('content', t(e.dataset.i18nContent)); });
    root.querySelectorAll('[data-year]').forEach(e => { e.textContent = new Date().getFullYear(); });
    const slot = root.getElementById ? root.getElementById('langSlot') : null;
    if (slot && !slot.firstChild) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lang'; b.id = 'langBtn';
      b.textContent = lang === 'ar' ? 'English' : 'العربية';
      b.title = lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية';
      b.lang = lang === 'ar' ? 'en' : 'ar';
      b.onclick = () => setLang(lang === 'ar' ? 'en' : 'ar');
      slot.append(b);
    }
  }

  function setLang(l) {
    try { localStorage.setItem('lang', l); } catch (e) {}
    location.reload();
  }
  // another Natiq window (or tab) changed the language: follow it
  window.addEventListener('storage', e => { if (e.key === 'lang') location.reload(); });

  // content pack for the current language (suggested phrases, word list, quick replies...)
  const C = D[lang] || D.en;
  // if a logo file is missing: show the plain text name instead (no fake logo)
  document.addEventListener('error', e => {
    const i = e.target;
    if (i && i.tagName === 'IMG' && i.dataset.fb !== undefined) {
      if (i.dataset.fb) { const s = document.createElement('span'); s.className = 'wordmark'; s.textContent = i.dataset.fb; i.replaceWith(s); }
      else i.style.display = 'none';
    }
  }, true);

  // POST/PUT/DELETE helper: adds the header our server requires. Returns the JSON plus _s (HTTP status).
  const post = async (p, b, m) => {
    const r = await fetch('/api/' + p, { method: m || 'POST', headers: { 'content-type': 'application/json', 'x-natiq': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }).catch(() => null);
    if (!r) return { _s: 0 };
    let j = {}; try { j = await r.json(); } catch (e) {}
    j._s = r.status; return j;
  };
  // signs for the camera: downloaded in pages (one response may not exceed 4.5 MB on Vercel)
  async function loadSigns(lg) {
    const out = {}; let after = '';
    for (;;) {
      const r = await fetch('/api/samples?lang=' + lg + '&after=' + encodeURIComponent(after));
      if (!r.ok) throw new Error('load');
      const d = await r.json(); Object.assign(out, d.signs || {});
      if (!d.next || d.next <= after) break; after = d.next;
    }
    return out;
  }

  window.L = { lang, t, apply, setLang, signLang, signName, signKey, norm, C, post, loadSigns };
})();
