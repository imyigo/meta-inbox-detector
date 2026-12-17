// Functions injected into the Meta Business Suite page. They only read what is already on screen.
// Each one must be self-contained because Chrome serialises it before injecting.

const readQuick = () => {
  const url = location.href;
  const loginWall = /facebook\.com\/(login|checkpoint|two_step)|business\.facebook\.com\/login/i.test(url);
  return {
    url,
    loginWall,
    vis: document.visibilityState,
    dirty: Boolean(window.__inboxReaderDirty),
    obsReady: Boolean(window.__inboxReaderObs),
    mutCount: window.__inboxReaderMutCount || 0,
    lastMutMs: window.__inboxReaderLastMutMs || 0,
    pageNowMs: Date.now()
  };
};

// Left-hand conversation list. Opens no conversation.
const readConversations = () => {
  const url = location.href;
  const bodyText = (document.body && document.body.innerText) || '';
  const loginWall =
    /facebook\.com\/(login|checkpoint|two_step)|business\.facebook\.com\/login/i.test(url) ||
    /Oturumunuzun süresi doldu|Session expired|Facebook'a Giriş Yap|Log into Facebook/i.test(bodyText.slice(0, 1200));
  if (loginWall) {
    return { status: 'logged_out', url, vis: document.visibilityState, pageNowMs: Date.now() };
  }

  const scrollers = [...document.querySelectorAll('div')].filter((el) => {
    const st = getComputedStyle(el);
    if (st.overflowY !== 'auto' && st.overflowY !== 'scroll') return false;
    const r = el.getBoundingClientRect();
    return el.scrollHeight > el.clientHeight + 30 && r.left < 500 && r.width > 200 && r.width < 560;
  });

  const sc = scrollers[0];
  if (!sc) {
    return { status: 'no_list', url, vis: document.visibilityState, pageNowMs: Date.now(), snippet: bodyText.slice(0, 300) };
  }

  if (!window.__inboxReaderObs || window.__inboxReaderObsTarget !== sc) {
    try { if (window.__inboxReaderObs) window.__inboxReaderObs.disconnect(); } catch {}
    window.__inboxReaderDirty = false;
    window.__inboxReaderMutCount = window.__inboxReaderMutCount || 0;
    const obs = new MutationObserver(() => {
      window.__inboxReaderDirty = true;
      window.__inboxReaderMutCount = (window.__inboxReaderMutCount || 0) + 1;
      window.__inboxReaderLastMutMs = Date.now();
    });
    obs.observe(sc, { childList: true, subtree: true, characterData: true });
    window.__inboxReaderObs = obs;
    window.__inboxReaderObsTarget = sc;
  }

  const wasDirty = Boolean(window.__inboxReaderDirty);
  window.__inboxReaderDirty = false;

  const candidates = [...sc.querySelectorAll('div')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.height >= 55 && r.height <= 145 && r.width >= 200 && r.width <= 490 && el.innerText && el.innerText.trim().includes('\n');
  });

  const items = [];
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (items.some((p) => Math.abs(p.y - r.top) < 25)) continue;

    const imgs = [...el.querySelectorAll('img')];
    let platform = '';
    for (const im of imgs) {
      const alt = (im.getAttribute('alt') || '').trim();
      if (alt === 'Instagram' || alt === 'Messenger') {
        platform = alt;
        break;
      }
    }
    if (!platform) {
      for (const im of imgs) {
        const src = im.getAttribute('src') || '';
        if (src.includes('cdninstagram')) { platform = 'Instagram'; break; }
      }
    }
    if (!platform) continue;

    const leafTexts = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const v = (node.nodeValue || '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
      if (!v) continue;
      const parent = node.parentElement;
      const fw = parent ? getComputedStyle(parent).fontWeight : '400';
      const title = parent ? (parent.getAttribute('title') || parent.getAttribute('aria-label') || '') : '';
      const pr = parent ? parent.getBoundingClientRect() : null;
      leafTexts.push({ t: v, fw, title, x: pr ? Math.round(pr.left) : 0, w: pr ? Math.round(pr.width) : 0 });
    }
    if (leafTexts.length < 2) continue;

    const ad = leafTexts[0].t;
    let rawPreview = leafTexts[1].t;
    const looksLikeDate = (s) => /^(bugün|bugun|dün|dun|şimdi|az önce|\d{1,2}:\d{2}|\d{1,2}\s+[a-zçğıöşü]+|pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar|pzt|sal|çar|per|cum|cmt|paz)$/i.test(s.trim());
    // Meta renders a hidden 1px "Bugün" next to the visible "12:34", so a clock value always wins.
    const timePool = leafTexts.slice(1).filter((l) => l.x >= 360 || looksLikeDate(l.t));
    const clockLeaf = timePool.find((l) => /^\d{1,2}:\d{2}$/.test(l.t));
    const visibleDateLeaf = timePool.find((l) => l.w > 2 && looksLikeDate(l.t));
    let rawTime = clockLeaf ? clockLeaf.t : (visibleDateLeaf ? visibleDateLeaf.t : (leafTexts[2] ? leafTexts[2].t : ''));
    let timeTitle = (clockLeaf || visibleDateLeaf || leafTexts[2] || {}).title || '';
    if (looksLikeDate(rawPreview) && (leafTexts[1].x >= 360 || !leafTexts[2] || looksLikeDate(leafTexts[2].t))) {
      rawPreview = '[Listede metin görünmüyor, sohbet açılmadı]';
    }
    const okunmamis = Number(leafTexts[0].fw) >= 600 || Number(leafTexts[1].fw) >= 600;

    items.push({
      y: Math.round(r.top),
      ad,
      platform,
      rawPreview,
      rawTime,
      timeTitle,
      okunmamis,
    });
    if (items.length >= 15) break;
  }

  return {
    status: items.length > 0 ? 'ok' : 'empty_list',
    url,
    vis: document.visibilityState,
    wasDirty,
    mutCount: window.__inboxReaderMutCount || 0,
    lastMutMs: window.__inboxReaderLastMutMs || 0,
    pageNowMs: Date.now(),
    items,
  };
};

// Post list on the Facebook / Instagram comments tab. Runs in the page world to read post ids and exact times.
const readPosts = () => {
  if (/\/(login|checkpoint|two_step)/i.test(location.pathname)) return { status: 'logged_out' };
  const found = new Map();
  for (const el of document.querySelectorAll('[role=presentation]')) {
    const key = Object.keys(el).find((k) => k.startsWith('__reactFiber'));
    let f = key && el[key];
    for (let i = 0; f && i < 25; i++, f = f.return) {
      const p = f.memoizedProps;
      if (!p || !p.timestampInMS || !p.fbItem) continue;
      const id = String(p.fbItem.id || '');
      if (id && !found.has(id)) {
        const lines = (el.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean);
        if (lines.length) found.set(id, { id, type: String(p.commType || ''), activityMs: Number(p.timestampInMS), title: lines[0].slice(0, 200), people: (lines[1] || '').slice(0, 200) });
      }
      break;
    }
  }
  const posts = [...found.values()].sort((a, b) => b.activityMs - a.activityMs);
  if (posts.length) return { status: 'ok', posts };
  // "No comments yet" looks the same as a page that is still loading, so wait a little before calling it empty.
  return { status: performance.now() > 20000 ? 'empty' : 'loading', posts };
};

// Comments of the post that is open on the right-hand side.
const readComments = () => {
  if (/\/(login|checkpoint|two_step)/i.test(location.pathname)) return { status: 'logged_out' };
  const now = Date.now();
  const UNIT = [
    [/^(şimdi|az önce|just now|now)/i, 0],
    [/^(sn|saniye|sec|second|s$)/i, 1e3], [/^(dk|dakika|min|m$)/i, 6e4], [/^(sa|saat|hour|hr)/i, 36e5],
    [/^(g$|gün|day|d$)/i, 864e5], [/^(hafta|week|w$)/i, 6048e5], [/^(ay|month|mo)/i, 2592e6], [/^(y$|yıl|year)/i, 31536e6],
  ];
  // One-letter units depend on the language: "16h" is 16 weeks (hafta) in Turkish, 16 hours in English; "22s" is 22 hours (saat) or 22 seconds.
  const turkish = (document.documentElement.lang || 'tr').startsWith('tr');
  const toIso = (raw) => {
    const s = String(raw || '').trim().toLowerCase();
    if (UNIT[0][0].test(s)) return new Date(now).toISOString();
    const m = /^(\d+|bir|yaklaşık bir|about an?|an?)\s*(.+)$/.exec(s);
    if (!m) return '';
    const n = Number(m[1]) || 1;
    const unit = m[2].replace(/\s+(önce|ago)$/, '').trim();
    const short = (turkish ? { s: 36e5, d: 6e4, h: 6048e5 } : { s: 1e3, d: 864e5, h: 36e5 })[unit];
    const ms = short || (UNIT.slice(1).find(([re]) => re.test(unit)) || [])[1];
    return ms ? new Date(now - n * ms).toISOString() : '';
  };
  // Facebook keeps the full date of a comment in its header ("11 Aralık 2026 Cuma, 12:42" / "Friday, December 11, 2026 at 12:42 PM").
  const MONTHS = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
  const exactIso = (text) => {
    const tr = /(\d{1,2}) (\p{L}+) (\d{4}) \p{L}+,? (?:saat )?(\d{1,2}):(\d{2})/u.exec(text);
    if (tr && MONTHS.includes(tr[2].toLocaleLowerCase('tr'))) return new Date(+tr[3], MONTHS.indexOf(tr[2].toLocaleLowerCase('tr')), +tr[1], +tr[4], +tr[5]).toISOString();
    const en = /([A-Z][a-z]+ \d{1,2}, \d{4}),? at (\d{1,2}:\d{2})\s*([AP]M)/.exec(text);
    const ms = en ? Date.parse(`${en[1]} ${en[2]} ${en[3]}`) : NaN;
    return Number.isNaN(ms) ? '' : new Date(ms).toISOString();
  };
  const lines = (el) => (el.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const replies = (text) => { const m = /(\d+)\s+(?:yanıtı|repl)|(?:yanıtları gör|view repl\w*)\s*\((\d+)\)/i.exec(text); return m ? Number(m[1] || m[2]) : 0; };
  const comments = [];

  if (location.pathname.includes('/inbox/facebook')) {
    const all = [...document.querySelectorAll('[role=article]')];
    if (!all.length) return { status: 'loading', comments };
    for (const a of all) {
      const label = a.getAttribute('aria-label') || '';
      const tr = /^(.+)['’]\S+ (?:(.+)['’]\S+ )?(yorumu|yorumuna yanıtı) (.+)$/.exec(label);
      const en = /^(Comment|Reply) by (.+?)(?: to (.+)['’]s (?:comment|reply))? ((?:about an?|an?|\d+) \w+ ago|just now)$/i.exec(label);
      if (!tr && !en) continue;
      const author = tr ? tr[1] : en[2];
      const time = tr ? tr[4] : en[4];
      const link = [...a.querySelectorAll('a[href*=comment_id]')].find((l) => l.closest('[role=article]') === a);
      const q = link ? new URL(link.href).searchParams : new URLSearchParams();
      const body = [...a.querySelectorAll('div[dir=auto]')].find((d) => !d.closest('a') && d.closest('[role=article]') === a);
      const text = body ? body.innerText.trim() : '';
      const exact = exactIso((a.innerText || '').split(text || '\u0000')[0]);
      comments.push({
        id: q.get('reply_comment_id') || q.get('comment_id') || `${author}|${text}`,
        parentAuthor: (tr ? tr[2] : en[3]) || '', author, text: text || '[no text: photo or sticker]', time, approxDate: exact || toIso(time), exact: !!exact, replies: 0,
      });
      // The "1 reply" button sits next to the comment, outside its article.
      let box = a;
      for (let i = 0; i < 3 && box.parentElement && box.parentElement.querySelectorAll('[role=article]').length === 1; i++) box = box.parentElement;
      comments[comments.length - 1].replies = replies(box.innerText || '');
    }
    return { status: 'ok', comments };
  }

  const anchors = [...document.querySelectorAll('a, [role=button], span')].filter((e) => !e.children.length && /^(Yanıtla|Reply)$/.test((e.textContent || '').trim()));
  for (const e of anchors) {
    const bar = e.parentElement;
    const box = bar && bar.parentElement;
    if (!box) continue;
    const time = lines(bar)[0] || '';
    const l = lines(box);
    const end = l.indexOf(time, 1);
    if (end < 1) continue;
    const author = l[0];
    const text = l.slice(1, end).join('\n');
    if (comments.some((c) => c.id === `${author}|${text}`)) continue;
    // The "View replies (1)" button sits outside the comment; climb while there is only this comment inside.
    let wide = box;
    while (wide.parentElement && anchors.filter((x) => wide.parentElement.contains(x)).length === 1) wide = wide.parentElement;
    // With several comments the button is in the next block of the same list.
    const next = wide.nextElementSibling;
    const below = next && !anchors.some((x) => next.contains(x)) ? next.innerText || '' : '';
    comments.push({ id: `${author}|${text}`, parentAuthor: '', author, text: text || '[no text]', time, approxDate: toIso(time), exact: false, replies: replies(`${wide.innerText || ''}\n${below}`) });
  }
  const done = comments.length || performance.now() > 20000;
  return { status: done ? 'ok' : 'loading', comments };
};
