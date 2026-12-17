// Paste this into Extensions > Apps Script of your own Google Sheet.
// Project Settings > Script properties: add a property named SECRET with the secret from the options page.
const TABS = {
  messages: { name: 'Messages', head: ['Key', 'Inbox', 'Platform', 'Name', 'Last message', 'Time shown', 'Unread', 'Updated'] },
  comments: { name: 'Comments', head: ['Key', 'Inbox', 'Platform', 'Post', 'Author', 'Comment', 'Approx. date', 'Replies', 'Added'] },
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || body.secret !== secret) return answer({ ok: false, error: 'Wrong secret' });
    const folder = body.folderId ? DriveApp.getFolderById(body.folderId) : null;
    if (body.test) return answer({ ok: true, folder: folder ? folder.getName() : '' });
    lock.waitLock(20000);
    const now = new Date();
    upsert(TABS.messages, (body.messages || []).map((m) => [m.key, m.inbox, m.platform, m.name, m.preview, m.time, m.unread ? 'Yes' : '', now]));
    upsert(TABS.comments, (body.comments || []).map((c) => [c.id, c.inbox, c.platform, c.post, c.author, c.text, c.approxDate ? new Date(c.approxDate) : '', c.replies, now]));
    if (folder) writeNotes(folder, body.messages || [], body.comments || [], now);
    return answer({ ok: true });
  } catch (err) {
    return answer({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function upsert(tab, rows) {
  if (!rows.length) return;
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(tab.name);
  if (!sheet) {
    sheet = book.insertSheet(tab.name);
    sheet.appendRow(tab.head);
    sheet.setFrozenRows(1);
  }
  const last = sheet.getLastRow();
  const keys = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getValues().map((r) => String(r[0])) : [];
  const fresh = [];
  for (const raw of rows) {
    const row = raw.map(plain);
    const at = keys.indexOf(String(raw[0]));
    if (at >= 0) sheet.getRange(at + 2, 1, 1, row.length).setValues([row]);
    else fresh.push(row);
  }
  if (fresh.length) sheet.getRange(sheet.getLastRow() + 1, 1, fresh.length, fresh[0].length).setValues(fresh);
}

// One .md file per person (messages) and one per platform (comments), inside a folder named after the inbox.
function writeNotes(root, messages, comments, now) {
  const stamp = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  const notes = {};
  const add = (inbox, file, line) => { const k = inbox + '\n' + file; (notes[k] = notes[k] || []).push('- **' + stamp + '** ' + line); };
  messages.forEach((m) => add(m.inbox, m.name + ' - ' + m.platform, oneLine(m.preview)));
  comments.forEach((c) => add(c.inbox, 'Comments - ' + c.platform, oneLine(c.author) + ' (' + oneLine(c.post) + '): ' + oneLine(c.text)));
  Object.keys(notes).forEach((k) => {
    const [inbox, title] = k.split('\n').map(fileName);
    const found = root.getFoldersByName(inbox);
    const dir = found.hasNext() ? found.next() : root.createFolder(inbox);
    const files = dir.getFilesByName(title + '.md');
    if (files.hasNext()) {
      const f = files.next();
      f.setContent(f.getBlob().getDataAsString('UTF-8').trimEnd() + '\n' + notes[k].join('\n') + '\n');
    } else dir.createFile(title + '.md', '# ' + title + '\n\n' + notes[k].join('\n') + '\n', 'text/markdown');
  });
}

function oneLine(v) { return String(v || '').replace(/\s*\n\s*/g, ' / '); }
function fileName(v) { return String(v || '').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 100) || 'Unnamed'; }

// Text that starts like a formula, or a long number, must stay text.
function plain(v) {
  return typeof v === 'string' && /^([=+\-@]|\d{6,}$)/.test(v) ? "'" + v : v;
}

function answer(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
