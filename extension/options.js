const TEXT = {
  en: {
    tagline: 'Reads your own Meta Business Suite inbox. Never clicks, never replies.',
    inboxes: 'Inboxes', inboxesHelp: 'Only the inboxes listed here are read.',
    link: 'Inbox link', name: 'Name', addInbox: 'Add inbox', messages: 'Messages', comments: 'Comments', remove: 'Remove',
    safeHelp: 'Open the inbox in Meta Business Suite, click a conversation whose last message is already yours, then copy the address. That conversation stays open in the background, so no customer sees “seen” because of this extension.',
    noSafe: 'No safe conversation: messages cannot be read. Remove it and add a link with a conversation open.',
    none: 'No inbox yet.',
    server: 'Server and MCP', serverHelp: 'Connect AI clients such as Claude through the companion server on your own computer.',
    serverOn: 'Connect to the server', serverUrl: 'Server address', state: 'Status', code: 'Pairing code',
    sheets: 'Google Sheets and Drive', folder: 'Drive folder link (optional)', folderHelp: 'If set, every person also gets a .md file in this folder.', badFolder: 'This is not a Google Drive folder link.', sheetsHelp: 'New messages and comments go straight to your own sheet through your own Apps Script. Setup steps are in docs/google-sheets.md.',
    sheetsOn: 'Write to Google Sheets', sheetsUrl: 'Apps Script web app address', secret: 'Secret', minutes: 'Check every (minutes)',
    makeSecret: 'Create and copy secret', test: 'Test connection', sync: 'Sync now',
    transfer: 'Move settings', transferHelp: 'The exported text leaves out the secret and the pairing identity.', export: 'Export', import: 'Import',
    save: 'Save settings', saved: 'Settings saved.', badLink: 'This is not a Meta Business Suite inbox link.', dup: 'This inbox is already listed.',
    needPerm: 'Google Sheets needs your permission to contact script.google.com.', badServer: 'The server address must start with ws:// or wss://.', badSheets: 'The address must start with https://script.google.com/.',
    secretCopied: 'Secret created and copied. Paste it into the script, then save.', tested: 'Sheets connection works.', started: 'Sync started.', badJson: 'The settings text could not be read.', imported: 'Settings loaded. Check them, then save.', unsaved: 'Not saved yet.',
    off: 'Off', connecting: 'Connecting', pairing: 'Waiting for approval on the server', connected: 'Connected', offline: 'Server not reachable',
    last: 'Last sync', never: 'No sync yet.', other: 'Türkçe',
  },
  tr: {
    tagline: 'Kendi Meta Business Suite gelen kutunu okur. Tıklamaz, cevap yazmaz.',
    inboxes: 'Gelen kutuları', inboxesHelp: 'Yalnızca buradaki gelen kutuları okunur.',
    link: 'Gelen kutusu bağlantısı', name: 'Ad', addInbox: 'Gelen kutusu ekle', messages: 'Mesajlar', comments: 'Yorumlar', remove: 'Kaldır',
    safeHelp: 'Meta Business Suite’te gelen kutusunu aç, son mesajı zaten sizden olan bir sohbete tıkla ve adresi kopyala. Arka planda o sohbet açık kalır, böylece bu eklenti yüzünden hiçbir müşteri “görüldü” görmez.',
    noSafe: 'Güvenli sohbet yok, mesajlar okunamaz. Kaldırıp bir sohbet açıkken kopyaladığın bağlantıyla yeniden ekle.',
    none: 'Henüz gelen kutusu yok.',
    server: 'Sunucu ve MCP', serverHelp: 'Claude gibi yapay zekâ araçlarını kendi bilgisayarındaki yardımcı sunucuyla bağlar.',
    serverOn: 'Sunucuya bağlan', serverUrl: 'Sunucu adresi', state: 'Durum', code: 'Eşleştirme kodu',
    sheets: 'Google Sheets ve Drive', folder: 'Drive klasörü bağlantısı (isteğe bağlı)', folderHelp: 'Doldurursan her kişi için bu klasöre bir .md dosyası da yazılır.', badFolder: 'Bu bir Google Drive klasör bağlantısı değil.', sheetsHelp: 'Yeni mesaj ve yorumlar, kendi Apps Script’in üzerinden doğrudan kendi tablona yazılır. Kurulum adımları: docs/google-sheets.md.',
    sheetsOn: 'Google Sheets’e yaz', sheetsUrl: 'Apps Script web uygulaması adresi', secret: 'Gizli anahtar', minutes: 'Kaç dakikada bir bakılsın',
    makeSecret: 'Anahtar oluştur ve kopyala', test: 'Bağlantıyı dene', sync: 'Şimdi eşitle',
    transfer: 'Ayarları taşı', transferHelp: 'Dışa aktarılan metinde gizli anahtar ve eşleştirme kimliği bulunmaz.', export: 'Dışa aktar', import: 'İçe aktar',
    save: 'Ayarları kaydet', saved: 'Ayarlar kaydedildi.', badLink: 'Bu bir Meta Business Suite gelen kutusu bağlantısı değil.', dup: 'Bu gelen kutusu zaten listede.',
    needPerm: 'Google Sheets için script.google.com adresine erişim izni gerekiyor.', badServer: 'Sunucu adresi ws:// ya da wss:// ile başlamalı.', badSheets: 'Adres https://script.google.com/ ile başlamalı.',
    secretCopied: 'Anahtar oluşturuldu ve kopyalandı. Betiğe yapıştır, sonra kaydet.', tested: 'Sheets bağlantısı çalışıyor.', started: 'Eşitleme başladı.', badJson: 'Ayar metni okunamadı.', imported: 'Ayarlar yüklendi. Kontrol edip kaydet.', unsaved: 'Henüz kaydedilmedi.',
    off: 'Kapalı', connecting: 'Bağlanıyor', pairing: 'Sunucuda onay bekliyor', connected: 'Bağlı', offline: 'Sunucuya ulaşılamıyor',
    last: 'Son eşitleme', never: 'Henüz eşitleme yapılmadı.', other: 'English',
  },
};
const $ = (id) => document.getElementById(id);
let lang = navigator.language.startsWith('tr') ? 'tr' : 'en';
let inboxes = [];
const t = (k) => TEXT[lang][k];

function say(text, bad = false) { $('msg').textContent = text; $('msg').className = bad ? 'bad' : ''; }

async function ask(message) {
  const r = await chrome.runtime.sendMessage(message);
  if (!r?.ok) throw new Error(r?.error || 'No answer');
  return r.data;
}

function parseLink(link) {
  let u;
  try { u = new URL(link); } catch { return null; }
  if (u.origin !== 'https://business.facebook.com' || !u.pathname.startsWith('/latest/inbox/')) return null;
  const q = (k) => u.searchParams.get(k) || '';
  const box = { businessId: q('business_id'), assetId: q('asset_id') || q('mailbox_id'), threadId: q('selected_item_id'), threadType: q('thread_type') };
  return cleanInbox(box);
}

// Everything that later becomes part of an address is checked here.
function cleanInbox(b) {
  const id = (v) => /^\d{5,25}$/.test(String(v || ''));
  if (!b || !id(b.businessId) || !id(b.assetId)) return null;
  const safe = /^\d{5,45}$/.test(String(b.threadId || '')) && /^(FB_MESSAGE|IG_MESSAGE)$/.test(b.threadType || '');
  return {
    name: String(b.name || '').slice(0, 60), businessId: String(b.businessId), assetId: String(b.assetId),
    threadId: safe ? String(b.threadId) : '', threadType: safe ? b.threadType : '',
    messages: b.messages !== false, comments: b.comments !== false,
  };
}

function draw() {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  $('lang').textContent = t('other');
  $('list').replaceChildren(...inboxes.map((b, i) => {
    const li = document.createElement('li');
    const info = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = b.name;
    const small = document.createElement('small');
    const missing = b.messages && !b.threadId;
    small.textContent = missing ? t('noSafe') : b.assetId;
    if (missing) small.className = 'bad';
    info.append(strong, small);
    const toggles = ['messages', 'comments'].map((k) => {
      const label = document.createElement('label');
      label.className = 'check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = b[k];
      input.addEventListener('change', () => { b[k] = input.checked; say(t('unsaved')); draw(); });
      const span = document.createElement('span');
      span.textContent = t(k);
      label.append(input, span);
      return label;
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'quiet';
    del.textContent = t('remove');
    del.addEventListener('click', () => { inboxes.splice(i, 1); say(t('unsaved')); draw(); });
    li.append(info, ...toggles, del);
    return li;
  }));
  if (!inboxes.length) { const li = document.createElement('li'); li.textContent = t('none'); $('list').append(li); }
}

function fill(c) {
  inboxes = (c.inboxes || []).map(cleanInbox).filter(Boolean);
  $('serverOn').checked = Boolean(c.server?.enabled);
  $('serverUrl').value = c.server?.url || 'ws://127.0.0.1:17435/extension';
  $('sheetsOn').checked = Boolean(c.sheets?.enabled);
  $('sheetsUrl').value = c.sheets?.url || '';
  if (c.sheets?.secret) $('secret').value = c.sheets.secret;
  $('folder').value = c.sheets?.folderId ? `https://drive.google.com/drive/folders/${c.sheets.folderId}` : '';
  $('minutes').value = c.sheets?.minutes || 5;
  draw();
}

// Accepts a folder link or a bare id. null = filled in but not a folder.
function folderId() {
  const v = $('folder').value.trim();
  if (!v) return '';
  const m = /^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([\w-]{15,80})/.exec(v) || /^([\w-]{15,80})$/.exec(v);
  return m ? m[1] : null;
}

const collect = () => ({
  inboxes,
  server: { enabled: $('serverOn').checked, url: $('serverUrl').value.trim() },
  sheets: { enabled: $('sheetsOn').checked, url: $('sheetsUrl').value.trim(), secret: $('secret').value, folderId: folderId(), minutes: Math.min(1440, Math.max(1, Number($('minutes').value) || 5)) },
});

const sheetsPermission = () => chrome.permissions.request({ origins: ['https://script.google.com/*', 'https://script.googleusercontent.com/*'] });

async function guarded(job) { try { await job(); } catch (e) { say(e.message, true); } }

$('lang').addEventListener('click', () => { lang = lang === 'tr' ? 'en' : 'tr'; draw(); status(); });
$('add').addEventListener('submit', (e) => {
  e.preventDefault();
  const box = parseLink($('link').value.trim());
  if (!box) return say(t('badLink'), true);
  if (inboxes.some((b) => b.assetId === box.assetId)) return say(t('dup'), true);
  inboxes.push({ ...box, name: $('name').value.trim() });
  $('add').reset();
  say(t('unsaved'));
  draw();
});
$('save').addEventListener('click', () => guarded(async () => {
  const c = collect();
  if (c.server.enabled && !/^wss?:\/\//.test(c.server.url)) throw new Error(t('badServer'));
  if (c.sheets.enabled && !c.sheets.url.startsWith('https://script.google.com/')) throw new Error(t('badSheets'));
  if (c.sheets.folderId === null) throw new Error(t('badFolder'));
  if (c.sheets.enabled && !(await sheetsPermission())) throw new Error(t('needPerm'));
  await chrome.storage.local.set({ config: c });
  await ask({ type: 'saved' });
  say(t('saved'));
  status();
}));
$('makeSecret').addEventListener('click', () => guarded(async () => {
  $('secret').value = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await navigator.clipboard.writeText($('secret').value);
  say(t('secretCopied'));
}));
$('test').addEventListener('click', () => guarded(async () => {
  const { sheets } = collect();
  if (!sheets.url.startsWith('https://script.google.com/')) throw new Error(t('badSheets'));
  if (sheets.folderId === null) throw new Error(t('badFolder'));
  if (!(await sheetsPermission())) throw new Error(t('needPerm'));
  await ask({ type: 'testSheets', sheets });
  say(t('tested'));
}));
$('sync').addEventListener('click', () => guarded(async () => { await ask({ type: 'syncNow' }); say(t('started')); }));
$('export').addEventListener('click', () => {
  const c = collect();
  delete c.sheets.secret;
  $('json').value = JSON.stringify(c, null, 2);
});
$('import').addEventListener('click', () => {
  try { fill(JSON.parse($('json').value)); say(t('imported')); } catch { say(t('badJson'), true); }
});

async function status() {
  try {
    const s = await ask({ type: 'status' });
    $('state').textContent = t(s.state);
    $('code').textContent = s.code;
    const l = s.lastSync;
    $('lastSync').textContent = l ? `${t('last')}: ${new Date(l.at).toLocaleString(lang)}${l.errors.length ? ` – ${l.errors.join('; ')}` : ''}` : t('never');
    $('lastSync').classList.toggle('bad', Boolean(l?.errors.length));
  } catch { /* the worker is starting */ }
}

chrome.storage.local.get('config').then(({ config = {} }) => { fill(config); status(); setInterval(status, 3000); });
