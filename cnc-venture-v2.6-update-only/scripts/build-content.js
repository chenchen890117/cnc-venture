#!/usr/bin/env node
/**
 * CnC Venture — static content build.
 *
 * Reads /content and writes finished HTML pages. Nothing to install, no
 * framework, no dependencies: Node's standard library only, so Netlify runs
 * `npm run build` and gets a plain static site out the other side.
 *
 *   /content/<category>/<slug>/meta.json   shared facts (dates, hero, related)
 *   /content/<category>/<slug>/en.md       English text
 *   /content/<category>/<slug>/zh-tw.md    Chinese text
 *   /content/<category>/<slug>/images/     photographs for that piece
 *
 * A piece may ship in one language only. When a translation is missing the
 * page for that language is simply not written, and — this is the part that
 * matters for SEO — the published language does not advertise an alternate
 * that does not exist.
 *
 * Run:  npm run build
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'content');
const IMG = path.join(ROOT, 'img');

const CFG = JSON.parse(fs.readFileSync(path.join(CONTENT, '_config.json'), 'utf8'));
const DOMAIN = CFG.domain.replace(/\/$/, '');
const CTA = CFG.cta;
const LANGS = CFG.languages;              // ['en', 'zh-tw']
const UI = CFG.ui;
const CATS = CFG.categories;
const CAT_BY_SLUG = Object.fromEntries(CATS.map((c) => [c.slug, c]));

const LANG_META = {
  'en':    { code: 'en',         slug: 'en',    oglocale: 'en_US', ogalt: 'zh_TW', hreflang: 'en' },
  'zh-tw': { code: 'zh-Hant-TW', slug: 'zh-tw', oglocale: 'zh_TW', ogalt: 'en_US', hreflang: 'zh-Hant-TW' },
};

const FONTS_EN =
  'https://fonts.googleapis.com/css2?' +
  'family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600' +
  '&family=Inter:wght@300;400;500;600&display=swap';
const FONTS_ZH =
  FONTS_EN.replace('&display=swap', '') +
  '&family=Noto+Sans+TC:wght@400;500;700;800;900&display=swap';

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E" +
  "%3Crect width='64' height='64' rx='12' fill='%2302383D'/%3E%3Ctext x='32' y='43' " +
  "font-family='Georgia,serif' font-size='30' fill='%23FBF8F3' text-anchor='middle'%3EC" +
  '%3C/text%3E%3C/svg%3E';

/* ─────────────────────────────────────────────────────────────────────────
   Small helpers
   ───────────────────────────────────────────────────────────────────────── */

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&(?![a-zA-Z#0-9]+;)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const attr = (s) => esc(s).replace(/"/g, '&quot;');

function walkDirs(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

function write(file, body) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
  return Buffer.byteLength(body);
}

/* Content-hash cache busting. /img is served with a long max-age, so a photo
   swapped under an existing filename would otherwise stay stale in browsers
   that already have it. The hash changes, the URL changes, the browser
   refetches — and unchanged files keep their cached copy. */
const VMAP = new Map();
function hashOf(rel) {
  if (VMAP.has(rel)) return VMAP.get(rel);
  const file = path.join(IMG, rel);
  let v = '';
  if (fs.existsSync(file)) {
    v = crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
  }
  VMAP.set(rel, v);
  return v;
}
function imgUrl(rel) {
  const v = hashOf(rel);
  return `/img/${rel}${v ? `?v=${v}` : ''}`;
}

/* The stylesheet and the script need this as much as the photographs do.
   They keep their filenames forever and are served with a long max-age, so a
   browser holding yesterday's style.css renders today's markup with
   yesterday's rules — new HTML, old CSS, and a page that looks like an
   unstyled document. Hashing the URL is what makes a redesign arrive. */
function assetUrl(rel) {
  const file = path.join(ROOT, rel.replace(/^\//, ''));
  if (!fs.existsSync(file)) return rel;
  const v = crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
  return `${rel}?v=${v}`;
}
const CSS_URL = assetUrl('/css/style.css');
const JS_URL = assetUrl('/js/main.js');

/* ─────────────────────────────────────────────────────────────────────────
   Markdown
   A deliberately small dialect. Everything an author needs, nothing that
   can produce a page we have not designed.
   ───────────────────────────────────────────────────────────────────────── */

function inlineMd(raw) {
  let t = esc(raw);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, txt, href) => {
    const ext = /^https?:/i.test(href);
    const rel = ext ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${attr(href)}"${rel}>${txt}</a>`;
  });
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return t;
}

/** Split `---` front matter from the body. */
function parseFrontMatter(src) {
  const text = src.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { data: {}, body: text.trim() };
  const data = {};
  let key = null;
  for (const line of m[1].split('\n')) {
    if (!line.trim()) continue;
    if (/^\s/.test(line) && key) {                 // indented continuation
      (data[key] = Array.isArray(data[key]) ? data[key] : []).push(line.trim());
      continue;
    }
    const kv = line.match(/^([A-Za-z][\w-]*)\s*:\s*(.*)$/);
    if (!kv) continue;
    key = kv[1];
    data[key] = kv[2].trim();                      // '' when a list follows
  }
  return { data, body: text.slice(m[0].length).trim() };
}

/* Modules that only an event page uses. `tier`, `day`, `card` and `stat` are
   written one after another and grouped into a set by groupRuns() below. */
const EVENT_DIRECTIVES = new Set(['facts', 'steps', 'tier', 'day', 'card',
                                  'stats', 'cta', 'rhythm', 'route']);
const GROUPED = { tier: 'tiers', day: 'days', card: 'cards', route: 'routes' };

/** Collapse each run of adjacent tier/day/card blocks into one set. */
function groupRuns(blocks) {
  const out = [];
  for (const b of blocks) {
    const set = GROUPED[b.t];
    const last = out[out.length - 1];
    if (set && last && last.t === set) { last.items.push(b); continue; }
    if (set) { out.push({ t: set, items: [b] }); continue; }
    out.push(b);
  }
  return out;
}

/** Body text -> an array of typed blocks. */
function parseBlocks(body) {
  const lines = body.split('\n');
  const blocks = [];
  let i = 0;

  const readDirective = (name, head) => {
    const fields = {};
    const items = [];
    const text = [];
    i++;
    while (i < lines.length && lines[i].trim() !== ':::') {
      const line = lines[i];
      const li = line.match(/^[-*]\s+(.*)$/);
      const kv = line.match(/^([A-Za-z][\w-]*)\s*:\s*(.*)$/);
      if (li) items.push(li[1].trim());
      else if (kv) fields[kv[1].toLowerCase()] = kv[2].trim();
      else if (line.trim()) text.push(line.trim());
      i++;
    }
    i++;                                            // consume the closing :::
    return { name, head, fields, items, text: text.join(' ') };
  };

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const dir = line.match(/^:::([a-z]+)\s*(.*)$/);
    if (dir) {
      const d = readDirective(dir[1], dir[2].trim());
      if (d.name === 'callout') {
        blocks.push({ t: 'callout', label: d.fields.label || '', title: d.fields.title || '',
                      items: d.items, note: d.fields.note || '', text: d.text });
      } else if (d.name === 'advisory') {
        blocks.push({ t: 'advisory', text: d.text || d.fields.text || '' });
      } else if (d.name === 'note') {
        blocks.push({ t: 'sidenote', text: d.text || '' });
      } else if (d.name === 'image') {
        const parts = d.head.split(/\s+/).filter(Boolean);
        blocks.push({
          t: 'image',
          files: (d.fields.file || parts[0] || '').split('|').map((s) => s.trim()).filter(Boolean),
          size: (d.fields.size || parts[1] || 'standard').toLowerCase(),
          alt: d.fields.alt || '',
          alt2: d.fields.alt2 || '',
          caption: d.fields.caption || '',
          credit: d.fields.credit || '',
        });
      } else if (EVENT_DIRECTIVES.has(d.name)) {
        /* Event modules. Each one is a small record: a few `Key: value` lines
           and `- a | b` rows. Writing several of the same kind in a row is how
           an author builds a set — the renderer groups them. */
        blocks.push({
          t: d.name, head: d.head, fields: d.fields, text: d.text,
          rows: d.items.map((r) => r.split('|').map((x) => x.trim())),
        });
      } else {
        throw new Error(`unknown directive :::${d.name}`);
      }
      continue;
    }

    const h = line.match(/^(#{2,4})\s+(.*)$/);
    if (h) {
      // `## Heading {#id}` gives a section an anchor to link to from the page.
      const a = h[2].match(/^(.*?)\s*\{#([A-Za-z][\w-]*)\}\s*$/);
      blocks.push({ t: `h${h[1].length}`,
                    text: (a ? a[1] : h[2]).trim(), id: a ? a[2] : null });
      i++; continue;
    }

    if (/^>\s?/.test(line)) {
      const quote = [];
      let who = '';
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        const t = lines[i].replace(/^>\s?/, '').trim();
        const a = t.match(/^(?:—|--|–)\s*(.+)$/);
        if (a) who = a[1].trim(); else if (t) quote.push(t);
        i++;
      }
      blocks.push({ t: 'quote', text: quote.join(' '), who });
      continue;
    }

    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const ordered = /^\d+\.\s+/.test(line);
      const items = [];
      while (i < lines.length &&
             (ordered ? /^\d+\.\s+/ : /^[-*]\s+/).test(lines[i])) {
        items.push(lines[i].replace(ordered ? /^\d+\.\s+/ : /^[-*]\s+/, '').trim());
        i++;
      }
      blocks.push({ t: ordered ? 'ol' : 'ul', items });
      continue;
    }

    if (/^(---|___|\*\*\*)\s*$/.test(line)) { blocks.push({ t: 'hr' }); i++; continue; }

    const para = [];
    while (i < lines.length && lines[i].trim() &&
           !/^(:::|#{2,4}\s|>|[-*]\s|\d+\.\s|---\s*$)/.test(lines[i])) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push({ t: 'p', text: para.join(' ') });
  }
  return groupRuns(blocks);
}

/* ─────────────────────────────────────────────────────────────────────────
   Block rendering
   ───────────────────────────────────────────────────────────────────────── */

const SIZES = new Set(['standard', 'wide', 'feature', 'portrait', 'duo', 'full']);

function figure(b, resolve) {
  let size = SIZES.has(b.size) ? b.size : 'standard';
  if (size === 'feature' || size === 'full') size = 'wide';   // one widest step
  const cap = [];
  if (b.caption) cap.push(inlineMd(b.caption));
  if (b.credit) cap.push(`<span class="credit">${inlineMd(b.credit)}</span>`);
  const caption = cap.length ? `<figcaption class="article-caption">${cap.join('')}</figcaption>` : '';
  const cls = `article-image article-image-${size}`;

  if (size === 'duo') {
    const [a, c] = b.files;
    const imgs = [[a, b.alt], [c, b.alt2 || b.alt]]
      .filter(([f]) => f)
      .map(([f, alt]) =>
        `<img src="${attr(imgUrl(resolve(f)))}" alt="${attr(alt)}" loading="lazy" decoding="async">`)
      .join('');
    return `<figure class="${cls}"><div class="pair">${imgs}</div>${caption}</figure>`;
  }
  const f = b.files[0];
  if (!f) return '';
  return `<figure class="${cls}">` +
    `<img src="${attr(imgUrl(resolve(f)))}" alt="${attr(b.alt)}" loading="lazy" decoding="async">` +
    `${caption}</figure>`;
}

function renderBlocks(blocks, resolve) {
  const out = [];
  for (const b of blocks) {
    switch (b.t) {
      case 'h2': out.push(`<h2${b.id ? ` id="${attr(b.id)}"` : ''}>${inlineMd(b.text)}</h2>`); break;
      case 'h3': out.push(`<h3${b.id ? ` id="${attr(b.id)}"` : ''}>${inlineMd(b.text)}</h3>`); break;
      case 'h4': out.push(`<h4${b.id ? ` id="${attr(b.id)}"` : ''}>${inlineMd(b.text)}</h4>`); break;
      case 'p':  out.push(`<p>${inlineMd(b.text)}</p>`); break;
      case 'hr': out.push('<hr>'); break;
      case 'ul': out.push(`<ul>${b.items.map((i) => `<li>${inlineMd(i)}</li>`).join('')}</ul>`); break;
      case 'ol': out.push(`<ol>${b.items.map((i) => `<li>${inlineMd(i)}</li>`).join('')}</ol>`); break;
      case 'quote': {
        const who = b.who ? `<div class="who">${inlineMd(b.who)}</div>` : '';
        out.push(`<blockquote class="article-pullquote"><p class="serif">${inlineMd(b.text)}</p>${who}</blockquote>`);
        break;
      }
      case 'callout': {
        const head = [];
        if (b.label) head.push(`<div class="lbl">${inlineMd(b.label)}</div>`);
        if (b.title) head.push(`<h3 class="serif">${inlineMd(b.title)}</h3>`);
        const body = [];
        if (b.items.length) body.push(`<ul>${b.items.map((i) => `<li>${inlineMd(i)}</li>`).join('')}</ul>`);
        if (b.text) body.push(`<p>${inlineMd(b.text)}</p>`);
        if (b.note) body.push(`<div class="cnote">${inlineMd(b.note)}</div>`);
        out.push(`<aside class="article-callout"><div>${head.join('')}</div><div>${body.join('')}</div></aside>`);
        break;
      }
      case 'advisory': out.push(`<aside class="article-advisory">${inlineMd(b.text)}</aside>`); break;
      case 'sidenote': out.push(`<aside class="article-aside">${inlineMd(b.text)}</aside>`); break;
      case 'image': out.push(figure(b, resolve)); break;

      /* ── Event modules ───────────────────────────────────────────────── */
      case 'facts': {
        const rows = b.rows.map(([k, v, note]) =>
          `<div class="ev-fact"><dt>${inlineMd(k || '')}</dt>` +
          `<dd><span class="v">${inlineMd(v || '')}</span>` +
          (note ? `<span class="n">${inlineMd(note)}</span>` : '') + '</dd></div>').join('');
        out.push(`<dl class="event-facts">${rows}</dl>`);
        break;
      }
      case 'rhythm': {
        const steps = b.rows.map(([time, what]) =>
          `<li><span class="t">${inlineMd(time || '')}</span>` +
          `<span class="w">${inlineMd(what || '')}</span></li>`).join('');
        const lbl = b.fields.label ? `<div class="lbl">${inlineMd(b.fields.label)}</div>` : '';
        out.push(`<div class="event-rhythm">${lbl}<ol>${steps}</ol></div>`);
        break;
      }
      case 'steps': {
        const steps = b.rows.map(([zh, en, body], n) =>
          `<li><span class="num">${String(n + 1).padStart(2, '0')}</span>` +
          `<h3>${inlineMd(zh || '')}</h3>` +
          (en ? `<div class="en">${inlineMd(en)}</div>` : '') +
          (body ? `<p>${inlineMd(body)}</p>` : '') + '</li>').join('');
        out.push(`<ol class="event-steps">${steps}</ol>`);
        break;
      }
      case 'stats': {
        const items = b.rows.map(([k, v]) =>
          `<li><span class="k">${inlineMd(k || '')}</span>` +
          `<span class="v">${inlineMd(v || '')}</span></li>`).join('');
        const tot = b.fields.total
          ? `<div class="total"><strong>${inlineMd(b.fields.total)}</strong>` +
            (b.fields.totallabel ? `<span>${inlineMd(b.fields.totallabel)}</span>` : '') + '</div>'
          : '';
        out.push(`<div class="event-stats">${tot}<ul>${items}</ul>` +
          (b.text ? `<p class="note">${inlineMd(b.text)}</p>` : '') + '</div>');
        break;
      }
      case 'days': {
        const cards = b.items.map((d) => {
          const f = d.fields;
          const bullets = d.rows.map(([x]) => `<li>${inlineMd(x)}</li>`).join('');
          return `<div class="ev-day${f.feature === 'yes' ? ' is-feature' : ''}">` +
            (f.weekday ? `<div class="wd">${inlineMd(f.weekday)}</div>` : '') +
            `<div class="dayno">${inlineMd(f.date || '')}</div>` +
            `<h3>${inlineMd(f.name || '')}</h3>` +
            (f.en ? `<div class="en">${inlineMd(f.en)}</div>` : '') +
            (bullets ? `<ul>${bullets}</ul>` : '') + '</div>';
        }).join('');
        out.push(`<div class="event-days">${cards}</div>`);
        break;
      }
      case 'cards': {
        const cards = b.items.map((c, n) => {
          const f = c.fields;
          const img = f.image
            ? `<div class="frame"><img src="${attr(imgUrl(resolve(f.image)))}" ` +
              `alt="${attr(f.alt || f.title || '')}" loading="lazy" decoding="async"></div>`
            : '';
          return `<div class="ev-card">${img}` +
            `<div class="hd"><span class="num">${String(n + 1).padStart(2, '0')}</span>` +
            (f.eyebrow ? `<span class="eyebrow">${inlineMd(f.eyebrow)}</span>` : '') + '</div>' +
            `<h3>${inlineMd(f.title || '')}</h3>` +
            (c.text ? `<p>${inlineMd(c.text)}</p>` : '') + '</div>';
        }).join('');
        out.push(`<div class="event-cards">${cards}</div>`);
        break;
      }
      case 'tiers': {
        // "USD 1,200" is a numeral and belongs in the display serif; "洽詢" /
        // "On enquiry" is a phrase and does not. Fraunces has no CJK coverage,
        // so a Chinese price set in it renders as a synthesised fallback —
        // mark it and let the stylesheet set it properly.
        const isPhrase = (v) => /[\u3000-\u9fff\uf900-\ufaff]/.test(v || '')
          || /[A-Za-z]{3,}/.test((v || '').replace(/^USD?\s*/i, ''));
        const priceCell = (label, value, unit, lead) => !value ? '' :
          `<div class="p${lead ? ' lead' : ''}">` +
          (label ? `<span class="who">${inlineMd(label)}</span>` : '') +
          `<strong${isPhrase(value) ? ' class="is-text"' : ''}>${inlineMd(value)}</strong>` +
          (unit ? `<span class="unit">${inlineMd(unit)}</span>` : '') + '</div>';

        const cards = b.items.map((t) => {
          const f = t.fields;
          const rows = t.rows.map(([k, v]) =>
            `<div class="r"><dt>${inlineMd(k || '')}</dt><dd>${inlineMd(v || '')}</dd></div>`).join('');
          const two = !!f.price2;
          const prices =
            priceCell(two ? f.pricelabel : '', f.price, f.unit, true) +
            priceCell(f.price2label, f.price2, f.unit2 || f.unit, false);
          return `<div class="ev-tier">` +
            `<div class="top">` +
            (f.eyebrow ? `<span class="eyebrow">${inlineMd(f.eyebrow)}</span>` : '') +
            (f.name ? `<span class="name">${inlineMd(f.name)}</span>` : '') +
            (f.badge ? `<span class="badge">${inlineMd(f.badge)}</span>` : '') + '</div>' +
            `<div class="prices${two ? ' two' : ''}">${prices}</div>` +
            (f.count ? `<div class="count">${inlineMd(f.count)}</div>` : '') +
            (rows ? `<dl>${rows}</dl>` : '') + '</div>';
        }).join('');
        out.push(`<div class="event-tiers">${cards}</div>`);
        break;
      }
      case 'routes': {
        // Two ways in. Each route states who it is for before it asks for a
        // click, so nobody has to open a form to find out it was the wrong one.
        const cols = b.items.map((rt) => {
          const f = rt.fields;
          const href = f.href || '#';
          const ext = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
          const bullets = rt.rows.map(([x]) => `<li>${inlineMd(x)}</li>`).join('');
          return `<div class="ev-route${f.pending === 'yes' ? ' is-pending' : ''}">` +
            `<div class="rt-top">` +
            `<h3>${inlineMd(f.name || '')}</h3>` +
            (f.badge ? `<span class="badge">${inlineMd(f.badge)}</span>` : '') + '</div>' +
            (f.sub ? `<div class="sub">${inlineMd(f.sub)}</div>` : '') +
            (bullets ? `<ul>${bullets}</ul>` : '') +
            (f.button ? `<a class="btn ${f.pending === 'yes' ? 'btn-lantern-ghost' : 'btn-lantern'}" ` +
              `href="${attr(href)}"${ext}>${inlineMd(f.button)}` +
              ' <span class="arw" aria-hidden="true">\u2192</span></a>' : '') +
            (f.note ? `<p class="note">${inlineMd(f.note)}</p>` : '') + '</div>';
        }).join('');
        out.push(`<div class="event-routes">${cols}</div>`);
        break;
      }
      case 'cta': {
        const f = b.fields;
        const href = f.href || '#';
        const ext = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
        out.push(`<div class="event-cta">` +
          (f.label ? `<div class="lbl">${inlineMd(f.label)}</div>` : '') +
          (f.title ? `<h3>${inlineMd(f.title)}</h3>` : '') +
          (b.text ? `<p>${inlineMd(b.text)}</p>` : '') +
          (f.button ? `<a class="btn btn-solid" href="${attr(href)}"${ext}>${inlineMd(f.button)}` +
            ' <span class="arw" aria-hidden="true">\u2192</span></a>' : '') +
          (f.note ? `<p class="note">${inlineMd(f.note)}</p>` : '') + '</div>');
        break;
      }
      default: throw new Error(`unrenderable block ${b.t}`);
    }
  }
  return out.join('\n        ');
}

/* ─────────────────────────────────────────────────────────────────────────
   Load /content
   ───────────────────────────────────────────────────────────────────────── */

function loadPieces() {
  const pieces = [];
  for (const cat of walkDirs(CONTENT)) {
    if (cat.startsWith('_') || cat.startsWith('.')) continue;
    // `events` is a section of its own, not a Journal category: an event has
    // its own template, its own URL space and no place in the category nav.
    if (cat !== 'events' && !CAT_BY_SLUG[cat]) {
      console.warn(`  ! skipped /content/${cat}/ — not a category in _config.json`);
      continue;
    }
    for (const slug of walkDirs(path.join(CONTENT, cat))) {
      const dir = path.join(CONTENT, cat, slug);
      const metaFile = path.join(dir, 'meta.json');
      if (!fs.existsSync(metaFile)) {
        console.warn(`  ! skipped /content/${cat}/${slug}/ — no meta.json`);
        continue;
      }
      const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      meta.category = meta.category || cat;
      meta.type = cat === 'events' ? 'event'
        : meta.type === 'project' ? 'project' : 'article';
      if (meta.draft === true) { console.log(`  – draft, not published: ${slug}`); continue; }

      // Photographs that live with the piece are copied into the shared image
      // folder under the slug, so an author only ever drops files in one place.
      const localImages = new Set();
      const imgDir = path.join(dir, 'images');
      if (fs.existsSync(imgDir)) {
        for (const f of fs.readdirSync(imgDir)) {
          if (f.startsWith('.')) continue;
          const dest = path.join(IMG, 'content', slug, f);
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.copyFileSync(path.join(imgDir, f), dest);
          localImages.add(f);
        }
      }
      const resolve = (f) =>
        localImages.has(f) ? `content/${slug}/${f}` : f;

      const langs = {};
      for (const lang of LANGS) {
        const file = path.join(dir, `${lang}.md`);
        if (!fs.existsSync(file)) continue;
        const { data, body } = parseFrontMatter(fs.readFileSync(file, 'utf8'));
        if (!data.title) {
          console.warn(`  ! ${cat}/${slug}/${lang}.md has no title — skipped`);
          continue;
        }
        langs[lang] = {
          ...data,
          facts: (Array.isArray(data.facts) ? data.facts : [])
            .map((r) => r.split('|').map((s) => s.trim()))
            .filter((p) => p.length >= 2),
          blocks: parseBlocks(body),
        };
      }
      if (!Object.keys(langs).length) {
        console.warn(`  ! ${cat}/${slug}/ has no usable translation — skipped`);
        continue;
      }
      const FOLDER = { event: 'events', project: 'projects', article: 'insights' };
      pieces.push({ slug, meta, langs, resolve, folder: FOLDER[meta.type] });
    }
  }
  // Newest first inside a listing; `order` in meta.json breaks ties explicitly.
  pieces.sort((a, b) =>
    (b.meta.published || '').localeCompare(a.meta.published || '') ||
    (a.meta.order ?? 999) - (b.meta.order ?? 999));
  return pieces;
}

/* ─────────────────────────────────────────────────────────────────────────
   Page chrome
   ───────────────────────────────────────────────────────────────────────── */

function head(o) {
  const L = LANG_META[o.lang];
  const alts = o.alts
    .map((a) => `<link rel="alternate" hreflang="${LANG_META[a].hreflang}" href="${DOMAIN}/${LANG_META[a].slug}/${o.path}">`)
    .join('\n');
  // x-default points at English when English exists, otherwise at the only
  // language that does. Never at a URL this build did not write.
  const xdef = o.alts.includes('en') ? 'en' : o.alts[0];
  const ogImg = `${DOMAIN}${imgUrl(o.hero)}`;
  const ld = o.ld ? `\n<script type="application/ld+json">\n${JSON.stringify(o.ld)}\n</script>` : '';
  const robots = o.noindex ? '\n<meta name="robots" content="noindex, follow">' : '';
  return `<!DOCTYPE html>
<html lang="${L.code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">

<title>${attr(o.title)} | CnC Venture</title>
<meta name="description" content="${attr(o.desc)}">${robots}

<link rel="canonical" href="${DOMAIN}/${L.slug}/${o.path}">
${alts}
<link rel="alternate" hreflang="x-default" href="${DOMAIN}/${LANG_META[xdef].slug}/${o.path}">

<meta name="theme-color" content="#02383D">

<meta property="og:type" content="${o.ogType || 'website'}">
<meta property="og:site_name" content="CnC Venture">
<meta property="og:locale" content="${L.oglocale}">
<meta property="og:locale:alternate" content="${L.ogalt}">
<meta property="og:title" content="${attr(o.title)}">
<meta property="og:description" content="${attr(o.desc)}">
<meta property="og:url" content="${DOMAIN}/${L.slug}/${o.path}">
<meta property="og:image" content="${attr(ogImg)}">
<meta property="og:image:alt" content="${attr(o.heroAlt || '')}">

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(o.title)}">
<meta name="twitter:description" content="${attr(o.desc)}">
<meta name="twitter:image" content="${attr(ogImg)}">

<link rel="icon" href="${FAVICON}">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${o.lang === 'zh-tw' ? FONTS_ZH : FONTS_EN}" rel="stylesheet">
<link rel="stylesheet" href="${CSS_URL}">${ld}
</head>
<body>
`;
}

function nav(lang, pagePath, alts) {
  const ui = UI[lang];
  const s = LANG_META[lang].slug;
  const links = ui.nav.map(([t, h]) => `<a href="${attr(h.replace('{s}', s))}">${esc(t)}</a>`).join('');
  const mob = ui.nav.map(([t, h]) => `<li><a href="${attr(h.replace('{s}', s))}">${esc(t)}</a></li>`).join('');

  // The switch offers the counterpart page only when it was actually written;
  // otherwise it goes to that language's homepage rather than a 404.
  const target = (l) => (alts.includes(l) ? `/${LANG_META[l].slug}/${pagePath}` : `/${LANG_META[l].slug}/`);
  const langBlock = (id) =>
    `<div class="lang" role="group" aria-label="${attr(ui.langLabel)}">` +
    `<a href="${attr(target('en'))}" lang="en"${lang === 'en' ? ' aria-current="true"' : ''}>EN</a>` +
    '<span class="bar" aria-hidden="true"></span>' +
    `<a href="${attr(target('zh-tw'))}" lang="zh-Hant"${lang === 'zh-tw' ? ' aria-current="true"' : ''}>繁中</a></div>`;

  return `<a class="skip-link" href="#main">${esc(ui.skip)}</a>

<header class="nav always-solid stuck" id="nav">
  <a class="mark" href="/${s}/"><b>CnC</b><span class="v serif">Venture</span></a>
  <nav class="nav-links" aria-label="${attr(ui.navLabel)}">${links}</nav>
  <div class="nav-right">
    ${langBlock()}
    <a class="btn btn-solid" href="${CTA}" target="_blank" rel="noopener noreferrer">${esc(ui.cta)} <span class="arw" aria-hidden="true">→</span></a>
    <button class="nav-toggle" id="navToggle" type="button"
            aria-label="${attr(ui.open)}" aria-expanded="false" aria-controls="mobileNav"
            data-label-open="${attr(ui.open)}" data-label-close="${attr(ui.close)}">
      <i aria-hidden="true"></i><i aria-hidden="true"></i>
    </button>
  </div>
</header>

<div class="mobile-nav" id="mobileNav" data-open="false" aria-hidden="true">
  <div class="mobile-nav-top">
    <a class="mark" href="/${s}/"><b>CnC</b><span class="v serif">Venture</span></a>
    <button class="close-btn" id="navClose" type="button" aria-label="${attr(ui.close)}"><span aria-hidden="true">✕</span></button>
  </div>
  <nav aria-label="${attr(ui.navLabelMobile)}"><ul>${mob}</ul></nav>
  <div class="mobile-nav-foot">
    ${langBlock()}
    <a class="btn btn-solid" href="${CTA}" target="_blank" rel="noopener noreferrer">${esc(ui.ctaLong)} <span class="arw" aria-hidden="true">→</span></a>
  </div>
</div>
`;
}

function footer(lang) {
  const ui = UI[lang];
  const s = LANG_META[lang].slug;
  const cols = ui.footer.map(([hd, items]) => {
    const li = items.map(([t, h]) => {
      if (!h) return `<li><span>${esc(t)}</span></li>`;
      const ext = /^https?:/.test(h) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<li><a href="${attr(h.replace('{s}', s))}"${ext}>${esc(t)}</a></li>`;
    }).join('');
    return `<div><h3>${esc(hd)}</h3><ul>${li}</ul></div>`;
  }).join('');
  return `
<footer class="foot">
  <div class="wrap">
    <div class="foot-top">
      <div>
        <a class="mark" href="/${s}/"><b>CnC</b><span class="v serif">Venture</span></a>
        <div class="tagline serif">${esc(ui.tagline)}</div>
      </div>
      ${cols}
    </div>
    <div class="foot-bot">
      <span>${esc(ui.copyright)}</span>
      <div class="lang" role="group" aria-label="${attr(ui.langLabel)}">
        <a href="/en/" lang="en">English</a>
        <span class="bar" aria-hidden="true"></span>
        <a href="/zh-tw/" lang="zh-Hant">繁體中文</a>
      </div>
      <span>${esc(ui.route)}</span>
    </div>
  </div>
</footer>

<script src="${JS_URL}" defer></script>
</body>
</html>
`;
}

function card(p, lang) {
  const s = LANG_META[lang].slug;
  const r = p.langs[lang];
  const cat = CAT_BY_SLUG[p.meta.category];
  const kicker = p.meta.type === 'event' ? (r.kicker || UI[lang].events) : (cat ? cat[lang] : '');
  const m = p.meta.type === 'project' ? (r.statusShort || '')
    : p.meta.type === 'event' ? (r.dateShort || r.dateLabel || '')
    : (r.readingTime || '');
  const sep = m ? '<span class="sep" aria-hidden="true"></span>' : '';
  return `
      <a class="rel reveal" href="/${s}/${p.folder}/${p.slug}/">
        <div class="frame"><img src="${attr(imgUrl(p.meta.hero))}" alt="${attr(r.heroAlt)}" loading="lazy" decoding="async"></div>
        <div class="kicker"><span class="cat">${esc(kicker)}</span>${sep}<span class="m">${esc(m)}</span></div>
        <h3 class="serif">${esc(r.title)}</h3>
        <p>${esc(r.cardBlurb || '')}</p>
      </a>`;
}

function closingCta(lang) {
  const ui = UI[lang];
  return `
<section class="article-cta">
  <div class="panel">
    <div class="label reveal">${esc(ui.ctaLabel)}</div>
    <h2 class="serif reveal" style="--d:80ms">${esc(ui.docCtaHead)}</h2>
    <p class="reveal" style="--d:160ms">${esc(ui.docCtaBody)}</p>
    <a class="btn btn-solid reveal" style="--d:240ms" href="${CTA}" target="_blank" rel="noopener noreferrer">${esc(ui.docCtaBtn)} <span class="arw" aria-hidden="true">→</span></a>
  </div>
</section>
`;
}

function catNav(lang, current) {
  const s = LANG_META[lang].slug;
  const all = `<a href="/${s}/insights/"${!current ? ' aria-current="page"' : ''}>${esc(UI[lang].allLabel || (lang === 'en' ? 'All' : '全部'))}</a>`;
  const items = CATS.map((c) =>
    `<a href="/${s}/insights/${c.slug}/"${current === c.slug ? ' aria-current="page"' : ''}>${esc(c[lang])}</a>`).join('');
  return `<nav class="cat-nav" aria-label="${attr(UI[lang].catLabel)}">${all}${items}</nav>`;
}

/* ─────────────────────────────────────────────────────────────────────────
   Pages
   ───────────────────────────────────────────────────────────────────────── */

const urls = [];   // for sitemap.xml

function renderPiece(p, lang, siblings, byslug) {
  const ui = UI[lang];
  const s = LANG_META[lang].slug;
  const r = p.langs[lang];
  const cat = CAT_BY_SLUG[p.meta.category];
  const isProject = p.meta.type === 'project';
  const pagePath = `${p.folder}/${p.slug}/`;
  const alts = LANGS.filter((l) => p.langs[l]);

  const crumbRoot = isProject ? ui.projects : ui.journal;
  const crumbRootHref = isProject ? `/${s}/projects/` : `/${s}/insights/`;
  const crumbs =
    `<nav class="crumbs" aria-label="${attr(ui.breadcrumb)}">` +
    `<a href="/${s}/">${esc(ui.home)}</a><span class="sep" aria-hidden="true">/</span>` +
    `<a href="${crumbRootHref}">${esc(crumbRoot)}</a><span class="sep" aria-hidden="true">/</span>` +
    `<span aria-current="page">${esc(r.crumb || r.title)}</span></nav>`;

  /* Every fact is stated exactly once on the page. A project carries its
     status, sector, market and phase in the overview panel, so the kicker
     names only the category and the metadata rule is dropped entirely. An
     article has no panel, so its rule carries reading time and date. */
  const kicker = isProject
    ? `<span class="cat">${esc(cat ? cat[lang] : '')}</span>`
    : `<span class="cat">${esc(cat ? cat[lang] : '')}</span>` +
      (r.readingTime
        ? `<span class="sep" aria-hidden="true"></span><span class="rt">${esc(r.readingTime)}</span>`
        : '');

  /* Display type has to answer to the words in it. A 60-character headline set
     at 82px is five ragged lines; the same headline at 64px is four deliberate
     ones. The threshold is a property of the template, not of any one article,
     so a long title typeset next year gets the same treatment. */
  const titleLen = lang === 'zh-tw'
    ? (r.title.match(/[\u3000-\u9fff\uf900-\ufaff]/g) || []).length || r.title.length
    : r.title.length;
  const titleClass = titleLen > (lang === 'zh-tw' ? 16 : 44) ? ' is-long' : '';

  const metaRow = isProject ? '' :
    `<div class="article-meta reveal" style="--d:200ms">` +
    `<span>${esc(ui.updatedLabel)} · ${esc(r.dateLabel || '')}</span></div>`;

  // Project overview: one designed information panel, immediately after the
  // hero. The date joins it here rather than repeating in a metadata rule.
  let overview = '';
  if (isProject && r.facts.length) {
    const facts = [...r.facts];
    if (r.dateLabel && !facts.some(([k]) => k === ui.updatedLabel)) {
      facts.push([ui.updatedLabel, r.dateLabel]);
    }
    const rows = facts.map(([k, v], n) =>
      `<div${n === 0 ? ' class="live"' : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    overview =
      `<section class="project-overview reveal" aria-label="${attr(ui.infoLabel)}">` +
      `<div class="po-label">${esc(ui.infoLabel)}</div><dl>${rows}</dl></section>`;
  }

  // Previous / next runs inside the same section, in listing order.
  const idx = siblings.findIndex((x) => x.slug === p.slug);
  const pn = (dir, other) => {
    if (!other) return '<span></span>';
    const label = dir === 'prev' ? ui.prevLabel : ui.nextLabel;
    const arrow = dir === 'prev' ? '←' : '→';
    const inner = dir === 'prev'
      ? `<span class="arw" aria-hidden="true">${arrow}</span> ${esc(label)}`
      : `${esc(label)} <span class="arw" aria-hidden="true">${arrow}</span>`;
    return `<a class="pn ${dir}" href="/${s}/${other.folder}/${other.slug}/">` +
      `<span class="dir">${inner}</span>` +
      `<h3 class="serif">${esc(other.langs[lang].title)}</h3></a>`;
  };
  const prev = siblings[idx - 1];
  const next = siblings[idx + 1];
  const pager = (prev || next) ? `
<nav class="article-pager" aria-label="${attr(ui.pagerLabel)}">
  <div class="row">${pn('prev', prev)}${pn('next', next)}</div>
</nav>
` : '';

  // Related reading: explicit picks first, then same-category fallback, so a
  // new piece always has neighbours without anyone maintaining a list.
  const picked = (p.meta.related || [])
    .map((sl) => byslug[sl]).filter((x) => x && x.langs[lang] && x.slug !== p.slug);
  const fallback = siblings.filter((x) =>
    x.slug !== p.slug && !picked.some((y) => y.slug === x.slug));
  const related = [...picked, ...fallback].slice(0, 3);
  const relatedBlock = related.length ? `
<section class="article-related">
  <div class="hd reveal">
    <h2>${esc(ui.related)}</h2>
    <span class="note">${esc(ui.relatedNote)}</span>
  </div>
  <div class="rel-grid">${related.map((x) => card(x, lang)).join('')}
  </div>
</section>
` : '';

  const ld = {
    '@context': 'https://schema.org',
    '@type': isProject ? 'CreativeWork' : 'Article',
    headline: r.title,
    description: r.description || '',
    inLanguage: LANG_META[lang].code,
    image: `${DOMAIN}${imgUrl(p.meta.hero)}`,
    datePublished: p.meta.published,
    dateModified: p.meta.updated || p.meta.published,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${DOMAIN}/${s}/${pagePath}` },
    publisher: { '@type': 'Organization', name: 'CnC Venture' },
  };

  const doc = head({
    lang, path: pagePath, alts, title: r.title, desc: r.description || r.standfirst || '',
    hero: p.meta.hero, heroAlt: r.heroAlt, ogType: 'article', ld,
  }) + nav(lang, pagePath, alts) + `
<main id="main">
<div class="article-shell on-light">
<article data-kind="${isProject ? 'project' : 'article'}">

  <header class="article-header">
    <div class="article-header-inner">
      ${crumbs}
      <div class="article-kicker reveal">${kicker}</div>
      <h1 class="article-title serif reveal${titleClass}" style="--d:60ms">${esc(r.title)}</h1>
      ${r.standfirst ? `<p class="article-deck reveal" style="--d:130ms">${inlineMd(r.standfirst)}</p>` : ''}
      ${metaRow}
    </div>
  </header>

  <figure class="article-hero reveal">
    <img src="${attr(imgUrl(p.meta.hero))}" alt="${attr(r.heroAlt)}" fetchpriority="high" decoding="async">
    ${r.heroCaption ? `<figcaption class="article-caption">${inlineMd(r.heroCaption)}</figcaption>` : ''}
  </figure>

  ${overview}

  <div class="article-layout">
    <div class="article-body">
      ${renderBlocks(r.blocks, p.resolve)}
    </div>
  </div>

  <div class="article-end">
    <a class="backlink" href="${crumbRootHref}"><span class="arw" aria-hidden="true">←</span> ${esc(isProject ? ui.backProjects : ui.back)}</a>
  </div>

</article>
${pager}${relatedBlock}${closingCta(lang)}</div>
</main>
${footer(lang)}`;

  const bytes = write(path.join(ROOT, s, p.folder, p.slug, 'index.html'), doc);
  urls.push({ loc: `${DOMAIN}/${s}/${pagePath}`, lastmod: p.meta.updated || p.meta.published,
              alts, path: pagePath });
  return bytes;
}

/* ─────────────────────────────────────────────────────────────────────────
   Event template

   An event answers different questions from an article: when, where, what is
   on each night, and how to take part. So it opens with a poster rather than a
   headline, and it ends with a form rather than more reading. Below the
   opening it shares the Journal's reading column, because it is still the same
   publication speaking.
   ───────────────────────────────────────────────────────────────────────── */
function renderEvent(p, lang) {
  const ui = UI[lang];
  const s = LANG_META[lang].slug;
  const r = p.langs[lang];
  const e = p.meta.event || {};
  const pagePath = `events/${p.slug}/`;
  const alts = LANGS.filter((l) => p.langs[l]);
  const form = r.formUrl || e.form || '';
  // With more than one way to apply, the opening button sends people to the
  // choice rather than picking one for them.
  const applyHref = r.ctaPrimaryHref || form;

  const crumbs =
    `<nav class="crumbs" aria-label="${attr(ui.breadcrumb)}">` +
    `<a href="/${s}/">${esc(ui.home)}</a><span class="sep" aria-hidden="true">/</span>` +
    `<a href="/${s}/events/">${esc(ui.events)}</a><span class="sep" aria-hidden="true">/</span>` +
    `<span aria-current="page">${esc(r.crumb || r.title)}</span></nav>`;

  const actions = [
    applyHref ? `<a class="btn btn-lantern" href="${attr(applyHref)}"${
      /^https?:/i.test(applyHref) ? ' target="_blank" rel="noopener noreferrer"' : ''
    }>${esc(r.ctaPrimary || ui.eventRegister)} <span class="arw" aria-hidden="true">→</span></a>` : '',
    r.ctaSecondary ? `<a class="btn btn-lantern-ghost" href="${attr(r.ctaSecondaryHref || '#join')}">${esc(r.ctaSecondary)}</a>` : '',
  ].filter(Boolean).join('');

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: r.title,
    description: r.description || '',
    inLanguage: LANG_META[lang].code,
    image: `${DOMAIN}${imgUrl(p.meta.hero)}`,
    startDate: e.startDate,
    endDate: e.endDate,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: e.venueName || '',
      address: { '@type': 'PostalAddress', addressLocality: e.city || '',
                 addressRegion: e.region || '', addressCountry: e.country || 'US' },
    },
    organizer: { '@type': 'Organization', name: 'CnC Venture', url: `${DOMAIN}/${s}/` },
  };
  if (form) ld.offers = { '@type': 'Offer', url: form, availability: 'https://schema.org/InStock' };

  const doc = head({
    lang, path: pagePath, alts, title: r.title, desc: r.description || r.standfirst || '',
    hero: p.meta.hero, heroAlt: r.heroAlt, ogType: 'article', ld,
  }) + nav(lang, pagePath, alts) + `
<main id="main">
<div class="event-page" data-event="${attr(p.slug)}">

  <header class="event-hero">
    <div class="event-glow" aria-hidden="true"></div>
    <div class="event-hero-inner">
      ${crumbs}
      <h1 class="event-wordmark serif">${(r.wordmark || r.title).split(/\s+/)
        .map((w) => `<span>${esc(w)}</span>`).join(' ')}</h1>
      ${r.nameLine ? `<div class="event-name serif">${esc(r.nameLine)}</div>` : ''}
      ${r.festivalLine ? `<div class="event-festival serif">${esc(r.festivalLine)}</div>` : ''}
      ${r.standfirst ? `<p class="event-tagline">${inlineMd(r.standfirst)}</p>` : ''}
      <div class="event-when">
        <div class="dates serif">${esc(r.dateLine || '')}</div>
        ${r.placeLine ? `<div class="place">${esc(r.placeLine)}</div>` : ''}
      </div>
      ${actions ? `<div class="event-actions">${actions}</div>` : ''}
      ${r.keywords ? `<div class="event-keywords">${esc(r.keywords)}</div>` : ''}
    </div>
  </header>

  <div class="article-shell on-light">
    <div class="article-layout">
      <div class="article-body event-body">
        ${renderBlocks(r.blocks, p.resolve)}
      </div>
    </div>
  </div>

</div>
</main>
${applyHref ? `
<div class="event-dock" role="complementary" aria-label="${attr(ui.eventRegister)}">
  <div class="inner">
    <div class="meta"><strong>${esc(r.wordmark || r.title)}</strong><span>${esc(r.dateLine || '')}</span></div>
    <a class="btn btn-lantern" href="${attr(applyHref)}"${
      /^https?:/i.test(applyHref) ? ' target="_blank" rel="noopener noreferrer"' : ''
    }>${esc(r.ctaPrimary || ui.eventRegister)} <span class="arw" aria-hidden="true">→</span></a>
  </div>
</div>
` : ''}${footer(lang)}`;

  const bytes = write(path.join(ROOT, s, 'events', p.slug, 'index.html'), doc);
  urls.push({ loc: `${DOMAIN}/${s}/${pagePath}`, lastmod: p.meta.updated || p.meta.published,
              alts, path: pagePath });
  return bytes;
}

function renderListing(o) {
  const { lang, pagePath, title, desc, stand, crumb, hero, heroAlt,
          pieces, current, showCatNav, empty, noindex } = o;
  const ui = UI[lang];
  const s = LANG_META[lang].slug;
  const alts = o.alts || LANGS;
  const crumbs =
    `<nav class="crumbs" aria-label="${attr(ui.breadcrumb)}">` +
    `<a href="/${s}/">${esc(ui.home)}</a><span class="sep" aria-hidden="true">/</span>` +
    (o.parent ? `<a href="${o.parent[1]}">${esc(o.parent[0])}</a><span class="sep" aria-hidden="true">/</span>` : '') +
    `<span aria-current="page">${esc(crumb)}</span></nav>`;

  const grid = pieces.length
    ? `<div class="listing-grid">
  <div class="rel-grid">${pieces.map((p) => card(p, lang)).join('')}
  </div>
</div>`
    : `<section class="listing empty"><div class="article-header-inner"><p class="article-deck">${esc(empty || ui.emptyCategory)}</p></div></section>`;

  const doc = head({ lang, path: pagePath, alts, title, desc, hero, heroAlt, noindex }) +
    nav(lang, pagePath, alts) + `
<main id="main">
<div class="article-shell on-light">
<section class="listing">
  <div class="article-header-inner">
    ${crumbs}
    <h1 class="serif reveal">${esc(title)}</h1>
    <p class="article-deck reveal" style="--d:120ms">${esc(stand)}</p>
  </div>
  ${showCatNav ? catNav(lang, current) : ''}
</section>
${grid}
${closingCta(lang)}</div>
</main>
${footer(lang)}`;

  const bytes = write(path.join(ROOT, s, pagePath, 'index.html'), doc);
  if (!noindex) urls.push({ loc: `${DOMAIN}/${s}/${pagePath}`, alts, path: pagePath });
  return bytes;
}

function sitemap() {
  const seen = new Set();
  const rows = [];
  // The two homepages are written by tools/build.py; they belong in the map.
  for (const l of LANGS) {
    rows.push({ loc: `${DOMAIN}/${LANG_META[l].slug}/`, alts: LANGS, path: '' });
  }
  rows.push(...urls);
  const body = rows.filter((u) => !seen.has(u.loc) && seen.add(u.loc)).map((u) => {
    const links = u.alts.map((a) =>
      `\n    <xhtml:link rel="alternate" hreflang="${LANG_META[a].hreflang}" href="${DOMAIN}/${LANG_META[a].slug}/${u.path}"/>`).join('');
    const xdef = u.alts.includes('en') ? 'en' : u.alts[0];
    return `  <url>\n    <loc>${u.loc}</loc>` +
      (u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : '') + links +
      `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${DOMAIN}/${LANG_META[xdef].slug}/${u.path}"/>` +
      '\n  </url>';
  }).join('\n');
  write(path.join(ROOT, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + body + '\n</urlset>\n');
  return seen.size;
}

/* ─────────────────────────────────────────────────────────────────────────
   Build
   ───────────────────────────────────────────────────────────────────────── */

function main() {
  const t0 = Date.now();
  console.log('\nCnC Venture — building /content\n');

  const pieces = loadPieces();
  const byslug = Object.fromEntries(pieces.map((p) => [p.slug, p]));

  // Guards. These are the two mistakes that produce a silently wrong site
  // rather than an error, so the build refuses to finish instead.
  const catSlugs = new Set(CATS.map((c) => c.slug));
  for (const p of pieces) {
    if (p.folder === 'insights' && catSlugs.has(p.slug)) {
      throw new Error(
        `slug "${p.slug}" collides with the category listing at /insights/${p.slug}/ — rename the folder`);
    }
    if (!fs.existsSync(path.join(IMG, p.meta.hero))) {
      throw new Error(`${p.slug}: hero image /img/${p.meta.hero} does not exist`);
    }
    for (const lang of LANGS) {
      const r = p.langs[lang];
      if (!r) continue;
      for (const b of r.blocks) {
        if (b.t !== 'image') continue;
        for (const f of b.files) {
          if (!fs.existsSync(path.join(IMG, p.resolve(f)))) {
            throw new Error(`${p.slug}/${lang}.md references a missing image: ${f}`);
          }
        }
        if (!b.alt) console.warn(`  ! ${p.slug}/${lang}.md — image ${b.files[0]} has no Alt:`);
      }
    }
    const missing = LANGS.filter((l) => !p.langs[l]);
    if (missing.length) console.log(`  · ${p.slug} — published in ${LANGS.filter((l) => p.langs[l]).join(', ')} only`);
  }

  let bytes = 0;
  let pages = 0;

  for (const lang of LANGS) {
    const live = pieces.filter((p) => p.langs[lang]);
    const articles = live.filter((p) => p.meta.type === 'article');
    const projects = live.filter((p) => p.meta.type === 'project');
    const events = live.filter((p) => p.meta.type === 'event');
    const s = LANG_META[lang].slug;
    const ui = UI[lang];

    for (const p of live) {
      // Previous / next runs across the whole section, not just one category:
      // otherwise the first piece filed under a new category is a dead end.
      const siblings = live.filter((x) => x.meta.type === p.meta.type);
      bytes += p.meta.type === 'event'
        ? renderEvent(p, lang)
        : renderPiece(p, lang, siblings, byslug);
      pages++;
      console.log(`  /${s}/${p.folder}/${p.slug}/`);
    }

    // Journal index — every article, whatever its category.
    bytes += renderListing({
      lang, pagePath: 'insights/', pieces: articles, showCatNav: true,
      title: ui.journal, crumb: ui.journal,
      desc: ui.journalDesc, stand: ui.journalStand,
      hero: 'insight-lead.jpg', heroAlt: ui.journalHeroAlt,
    });
    pages++;

    // One listing per category. An empty category still gets a page so the
    // navigation is never a dead link, but it stays out of the index.
    for (const c of CATS) {
      const inCat = live.filter((p) => p.meta.category === c.slug);
      bytes += renderListing({
        lang, pagePath: `insights/${c.slug}/`, pieces: inCat, showCatNav: true, current: c.slug,
        title: c[lang], crumb: c[lang],
        desc: lang === 'en' ? c.blurb_en : c.blurb_zh,
        stand: lang === 'en' ? c.blurb_en : c.blurb_zh,
        hero: inCat.length ? inCat[0].meta.hero : 'insight-lead.jpg',
        heroAlt: inCat.length ? inCat[0].langs[lang].heroAlt : ui.journalHeroAlt,
        parent: [ui.journal, `/${s}/insights/`],
        noindex: inCat.length === 0,
      });
      pages++;
    }

    // The events section gets a root of its own, so /events/ is never a 404.
    if (events.length) {
      bytes += renderListing({
        lang, pagePath: 'events/', pieces: events,
        title: ui.events, crumb: ui.events,
        desc: ui.eventsDesc, stand: ui.eventsStand,
        hero: events[0].meta.hero, heroAlt: events[0].langs[lang].heroAlt,
      });
      pages++;
    }

    // Expansion in Progress keeps its own section and its own URL.
    bytes += renderListing({
      lang, pagePath: 'projects/', pieces: projects,
      title: ui.projects, crumb: ui.projects,
      desc: ui.projectsDesc, stand: ui.projectsStand,
      hero: 'hero-startup-project.jpg', heroAlt: ui.projectsHeroAlt,
    });
    pages++;
    console.log(`  /${s}/insights/  /${s}/projects/  + ${CATS.length} category pages`);
  }

  const n = sitemap();
  console.log(`\n  sitemap.xml — ${n} URLs`);
  console.log(`\n${pages} pages, ${(bytes / 1024).toFixed(0)} KB, ${Date.now() - t0} ms\n`);
}

main();
