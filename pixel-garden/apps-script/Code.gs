// Pixel Garden sync, running in your own Google account.
// It keeps one copy of your garden that all your devices share, and it fetches your
// Schoology calendar for the website (browsers are not allowed to read that link directly).
// Nothing here is shared with anyone: the garden is stored in this script's own properties.

const PROPS = PropertiesService.getScriptProperties();
const CHUNK = 4000; // characters per stored piece (each property holds up to 9 KB)

function doGet() {
  return ContentService.createTextOutput('Pixel Garden sync is running. Copy this page\'s web address into the garden\'s SYNC DEVICES box.');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return reply({ ok: false, error: 'bad request' }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return reply(handle(req)); }
  catch (err) { return reply({ ok: false, error: String(err && err.message || err) }); }
  finally { lock.releaseLock(); }
}

function handle(req) {
  const saved = PROPS.getProperty('key');
  const rev = Number(PROPS.getProperty('rev') || 0);
  if (req.action === 'claim') {
    // The first device to connect sets the secret key. Every later request must carry it.
    if (!req.key || String(req.key).length < 24) return { ok: false, error: 'key too short' };
    if (saved && saved !== req.key) return { ok: false, error: 'locked' };
    if (!saved) PROPS.setProperty('key', req.key);
    return { ok: true, rev };
  }
  if (!saved || req.key !== saved) return { ok: false, error: 'wrong key' };

  if (req.action === 'get') return { ok: true, rev, state: readState() };

  if (req.action === 'put') {
    if (req.baseRev !== rev) return { ok: false, error: 'conflict', rev, state: readState() };
    writeState(req.state);
    PROPS.setProperty('rev', String(rev + 1));
    return { ok: true, rev: rev + 1 };
  }

  if (req.action === 'ical') {
    const url = String(req.url || '').trim().replace(/^webcal:\/\//i, 'https://');
    if (!/^https:\/\//i.test(url)) return { ok: false, error: 'not a web link' };
    const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200) return { ok: false, error: 'Schoology answered ' + r.getResponseCode() };
    const text = r.getContentText();
    if (text.indexOf('BEGIN:VCALENDAR') < 0) return { ok: false, error: 'That link did not return a calendar' };
    return { ok: true, text };
  }
  return { ok: false, error: 'unknown action' };
}

function readState() {
  const n = Number(PROPS.getProperty('chunks') || 0);
  if (!n) return null;
  let json = '';
  for (let i = 0; i < n; i++) json += PROPS.getProperty('s' + i) || '';
  try { return JSON.parse(json); } catch (err) { return null; }
}

function writeState(state) {
  const json = JSON.stringify(state);
  const old = Number(PROPS.getProperty('chunks') || 0);
  const parts = {};
  let n = 0;
  for (let i = 0; i < json.length; i += CHUNK) parts['s' + (n++)] = json.slice(i, i + CHUNK);
  parts.chunks = String(n);
  PROPS.setProperties(parts);
  for (let i = n; i < old; i++) PROPS.deleteProperty('s' + i);
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run this from the editor only if you want to start over (for example, a lost key).
function resetSync() {
  PROPS.deleteAllProperties();
}
