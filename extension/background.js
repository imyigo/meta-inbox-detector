// Meta Inbox Detector: reads the inboxes configured on the options page. It never clicks, types or replies.
// The companion server can only ask for the fixed jobs in JOBS below; it cannot send code.
importScripts('readers.js'); // readQuick, readConversations, readPosts, readComments

const INBOX = 'https://business.facebook.com/latest/inbox/';
const DEFAULTS = {
  inboxes: [], // { name, businessId, assetId, threadId, threadType, messages, comments }
  server: { enabled: false, url: 'ws://127.0.0.1:17435/extension' },
  sheets: { enabled: false, url: '', secret: '', minutes: 5, folderId: '' },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getConfig() {
  const { config = {} } = await chrome.storage.local.get('config');
  return {
    inboxes: config.inboxes || [],
    server: { ...DEFAULTS.server, ...config.server },
    sheets: { ...DEFAULTS.sheets, ...config.sheets },
  };
}

async function findInbox(assetId) {
  const box = (await getConfig()).inboxes.find((i) => i.assetId === String(assetId));
  if (!box) throw new Error('This inbox is not enabled on the options page');
  return box;
}

const baseQuery = (box) => `business_id=${box.businessId}&asset_id=${box.assetId}&mailbox_id=${box.assetId}`;
const messagesUrl = (box) =>
  `${INBOX}all?${baseQuery(box)}${box.threadId ? `&selected_item_id=${box.threadId}&thread_type=${box.threadType}` : ''}`;

async function run(tabId, func, world = 'ISOLATED') {
  const [r] = await chrome.scripting.executeScript({ target: { tabId }, func, world });
  return r.result;
}

// --- Messages: one background tab per inbox, only the left-hand list is read ---
async function messageTabs() {
  const { inboxes } = await getConfig();
  const tabs = await chrome.tabs.query({ url: `${INBOX}*` });
  return tabs.flatMap((t) => {
    const u = new URL(t.url);
    const box = u.pathname === '/latest/inbox/all' && inboxes.find((i) => i.messages && i.assetId === u.searchParams.get('asset_id'));
    return box ? [{ id: t.id, windowId: t.windowId, url: t.url, assetId: box.assetId }] : [];
  });
}

// Chrome kills background tabs when memory runs out. Such a tab keeps its address but cannot be read, so load it again.
const revived = new Map();
async function readMessages(tabId, func) {
  const tab = (await messageTabs()).find((t) => t.id === tabId);
  if (!tab) throw new Error(`Tab is not an enabled inbox: ${tabId}`);
  try { return await run(tabId, func); } catch (e) {
    if (/Cannot access contents|error page/i.test(e.message) && Date.now() - (revived.get(tabId) || 0) > 60000) {
      revived.set(tabId, Date.now());
      await chrome.tabs.update(tabId, { url: messagesUrl(await findInbox(tab.assetId)) });
      throw new Error('The tab had crashed and is being loaded again');
    }
    throw e;
  }
}

async function openMessages(assetId) {
  const box = await findInbox(assetId);
  if (!box.messages) throw new Error('Messages are turned off for this inbox');
  // Without a chosen conversation Meta opens the newest one by itself and marks it as seen.
  if (!box.threadId) throw new Error('Choose a safe conversation for this inbox on the options page first');
  const tab = await chrome.tabs.create({ url: messagesUrl(box), active: false });
  return { id: tab.id };
}

async function conversations(assetId) {
  let tab = (await messageTabs()).find((t) => t.assetId === String(assetId));
  if (!tab) tab = await openMessages(assetId);
  return waitFor(() => readMessages(tab.id, readConversations), (r) => r && (r.status === 'ok' || r.status === 'logged_out'));
}

// --- Comments: one shared background tab, jobs run one after another ---
let queue = Promise.resolve();
let closing = null;
const inQueue = (job) => {
  clearTimeout(closing);
  const next = queue.then(job, job);
  queue = next.catch(() => {});
  const mine = queue;
  // Free the memory once no comment job has arrived for a while.
  mine.then(() => { if (queue === mine) { clearTimeout(closing); closing = setTimeout(closeCommentTab, 20000); } });
  return next;
};
async function closeCommentTab() {
  const { commentTab } = await chrome.storage.session.get('commentTab');
  await chrome.storage.session.remove('commentTab');
  const tab = commentTab && await chrome.tabs.get(commentTab).catch(() => null);
  if (tab && (tab.url || '').startsWith(INBOX)) await chrome.tabs.remove(tab.id).catch(() => {});
}

async function waitFor(read, ready, ms = 30000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try { last = await read(); if (ready(last)) return last; } catch (e) { last = { status: 'error', error: e.message }; }
    await sleep(1000);
  }
  return last || { status: 'timeout' };
}

async function commentPage(box, platform, post) {
  if (!['facebook', 'instagram'].includes(platform)) throw new Error('platform must be facebook or instagram');
  if (!box.comments) throw new Error('Comments are turned off for this inbox');
  let url = `${INBOX}${platform}?${baseQuery(box)}`;
  if (post) {
    if (!/^\d{5,25}$/.test(post.id) || !/^[A-Z_]{3,40}$/.test(post.type)) throw new Error('Invalid post');
    url += `&selected_item_id=${post.id}&thread_type=${post.type}`;
  }
  const { commentTab } = await chrome.storage.session.get('commentTab');
  let tab = null;
  if (commentTab) tab = await chrome.tabs.get(commentTab).catch(() => null);
  if (tab && !(tab.url || '').startsWith(INBOX)) tab = null; // the tab was reused for something else
  if (tab) await chrome.tabs.update(tab.id, { url });
  else {
    tab = await chrome.tabs.create({ url, active: false });
    await chrome.storage.session.set({ commentTab: tab.id });
  }
  await sleep(1500);
  return tab.id;
}

const posts = (assetId, platform) => inQueue(async () => {
  const tabId = await commentPage(await findInbox(assetId), platform);
  return waitFor(() => run(tabId, readPosts, 'MAIN'), (r) => r && r.status !== 'loading');
});

const comments = (assetId, platform, post) => inQueue(async () => {
  const tabId = await commentPage(await findInbox(assetId), platform, post);
  let previous = -1;
  return waitFor(() => run(tabId, readComments), (r) => {
    if (!r || r.status === 'loading') return false;
    const settled = r.status !== 'ok' || r.comments.length === previous; // same count twice = finished loading
    previous = r.comments?.length ?? -1;
    return settled;
  });
});

const JOBS = {
  inboxes: async () => (await getConfig()).inboxes.map(({ name, assetId, messages, comments: c }) => ({ name, assetId, messages, comments: c })),
  tabs: messageTabs,
  open: (i) => openMessages(i.assetId),
  quick: (i) => readMessages(i.tabId, readQuick),
  list: (i) => readMessages(i.tabId, readConversations),
  conversations: (i) => conversations(i.assetId),
  posts: (i) => posts(i.assetId, i.platform),
  comments: (i) => comments(i.assetId, i.platform, i.post || {}),
};

// --- Companion server (MCP) ---
let ws = null;
let wsState = 'off'; // off | connecting | pairing | connected | offline
let beat = null;

async function identity() {
  let { identity: id } = await chrome.storage.local.get('identity');
  if (!id) {
    id = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await chrome.storage.local.set({ identity: id });
  }
  return id;
}

async function pairingCode() {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(await identity()));
  return [...new Uint8Array(h)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function setState(state) {
  wsState = state;
  const [text, color] = { connected: ['ok', '#1a7f37'], pairing: ['?', '#b35900'], offline: ['x', '#b00020'] }[state] || ['', '#666666'];
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
}

async function connect() {
  const { server } = await getConfig();
  if (!server.enabled) {
    const old = ws;
    ws = null;
    if (old) old.close();
    return setState('off');
  }
  if (ws && ws.readyState <= 1) return;
  let mine;
  try { mine = new WebSocket(server.url); } catch { return setState('offline'); }
  ws = mine;
  if (wsState !== 'offline') setState('connecting');
  mine.onopen = async () => {
    mine.send(JSON.stringify({ type: 'hello', identity: await identity(), version: chrome.runtime.getManifest().version }));
    clearInterval(beat);
    beat = setInterval(() => { if (mine.readyState === 1) mine.send('{"type":"ping"}'); }, 15000);
  };
  mine.onmessage = async (e) => {
    const m = JSON.parse(e.data);
    if (m.type === 'state') return setState(m.approved ? 'connected' : 'pairing');
    if (m.type !== 'job') return;
    let reply;
    try {
      if (!Object.hasOwn(JOBS, m.name)) throw new Error('Unknown job');
      reply = { type: 'result', no: m.no, data: await JOBS[m.name](m.input || {}) };
    } catch (err) { reply = { type: 'result', no: m.no, error: String(err.message || err) }; }
    if (mine.readyState === 1) mine.send(JSON.stringify(reply));
  };
  mine.onclose = () => {
    if (ws !== mine) return;
    clearInterval(beat);
    ws = null;
    setState('offline');
    setTimeout(connect, 5000);
  };
  mine.onerror = () => {};
}

// --- Google Sheets (the user's own Apps Script web app) ---
async function sendToSheets(sheets, body) {
  const res = await fetch(sheets.url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ secret: sheets.secret, folderId: sheets.folderId, ...body }) });
  const text = await res.text();
  let out;
  try { out = JSON.parse(text); } catch { throw new Error(`Unexpected answer from Apps Script (HTTP ${res.status})`); }
  if (!out.ok) throw new Error(out.error || 'Apps Script refused the request');
  return out;
}

let syncing = false;
async function syncSheets() {
  const cfg = await getConfig();
  if (!cfg.sheets.enabled || !cfg.sheets.url || syncing) return;
  syncing = true;
  const errors = [];
  try {
    const { seen = { messages: {}, posts: {}, comments: {} } } = await chrome.storage.local.get('seen');
    for (const box of cfg.inboxes) {
      try {
        if (box.messages) {
          const r = await conversations(box.assetId);
          if (r.status !== 'ok') throw new Error(`messages: ${r.status}`);
          const fresh = r.items
            .map((i) => ({ key: `${box.assetId}|${i.platform}|${i.ad}`, inbox: box.name, platform: i.platform, name: i.ad, preview: i.rawPreview, time: i.rawTime, unread: i.okunmamis }))
            .filter((i) => seen.messages[i.key] !== i.preview);
          if (fresh.length) await sendToSheets(cfg.sheets, { messages: fresh });
          for (const i of fresh) seen.messages[i.key] = i.preview;
        }
        for (const platform of box.comments ? ['facebook', 'instagram'] : []) {
          const list = await posts(box.assetId, platform);
          if (list.status === 'empty') continue;
          if (list.status !== 'ok') throw new Error(`${platform} comments: ${list.status}`);
          const weekAgo = Date.now() - 7 * 864e5;
          for (const p of list.posts.filter((x) => x.activityMs > Math.max(seen.posts[x.id] || 0, weekAgo))) {
            const c = await comments(box.assetId, platform, p);
            if (c.status !== 'ok') throw new Error(`${platform} post: ${c.status}`);
            const fresh = c.comments.filter((x) => !seen.comments[x.id]).map((x) => ({ ...x, inbox: box.name, platform, post: p.title }));
            if (fresh.length) await sendToSheets(cfg.sheets, { comments: fresh });
            for (const x of fresh) seen.comments[x.id] = 1;
            seen.posts[p.id] = p.activityMs;
          }
        }
      } catch (e) { errors.push(`${box.name}: ${e.message}`); }
      await chrome.storage.local.set({ seen });
    }
  } finally {
    syncing = false;
    await chrome.storage.local.set({ lastSync: { at: Date.now(), errors } });
  }
}

// --- Options page ---
chrome.runtime.onMessage.addListener((m, sender, answer) => {
  if (sender.id !== chrome.runtime.id) return;
  (async () => {
    if (m.type === 'status') {
      const { lastSync = null } = await chrome.storage.local.get('lastSync');
      return { state: wsState, code: await pairingCode(), lastSync, syncing };
    }
    if (m.type === 'saved') { await schedule(); if (ws) { const old = ws; ws = null; old.close(); } await connect(); return {}; }
    if (m.type === 'testSheets') return sendToSheets(m.sheets, { test: true });
    if (m.type === 'syncNow') { syncSheets(); return {}; }
    throw new Error('Unknown message');
  })().then((data) => answer({ ok: true, data }), (e) => answer({ ok: false, error: e.message }));
  return true;
});

async function schedule() {
  const { sheets } = await getConfig();
  await chrome.alarms.clear('sheets');
  if (sheets.enabled) chrome.alarms.create('sheets', { periodInMinutes: Math.max(1, Number(sheets.minutes) || 5), delayInMinutes: 0.5 });
}

chrome.alarms.create('connect', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((a) => (a.name === 'sheets' ? syncSheets() : connect()));
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.runtime.onStartup.addListener(() => { schedule(); connect(); });
chrome.runtime.onInstalled.addListener(({ reason }) => { schedule(); if (reason === 'install') chrome.runtime.openOptionsPage(); });
connect();
