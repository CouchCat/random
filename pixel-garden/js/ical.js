// Minimal iCalendar (.ics) reader, tuned for Schoology calendar feeds.
window.PG = window.PG || {};

PG.parseICal = function (text) {
  // Unfold continuation lines (lines that start with a space or tab).
  const lines = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const events = [];
  let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') { if (cur) events.push(cur); cur = null; continue; }
    if (!cur) continue;
    const colon = findValueColon(line);
    if (colon < 0) continue;
    const head = line.slice(0, colon);
    const value = line.slice(colon + 1);
    const parts = head.split(';');
    const name = parts[0].toUpperCase();
    const params = {};
    for (const p of parts.slice(1)) {
      const eq = p.indexOf('=');
      if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '');
    }
    if (!(name in cur)) cur[name] = { value, params };
  }

  return events.map(ev => {
    const get = k => (ev[k] ? unescapeText(ev[k].value) : '');
    const start = ev.DTSTART || ev.DUE || ev.DTEND;
    if (!start) return null;
    const when = parseDate(start.value, start.params);
    if (!when) return null;
    const desc = get('DESCRIPTION');
    let url = get('URL');
    if (!url) {
      const m = desc.match(/https?:\/\/[^\s<>"]+/);
      if (m) url = m[0];
    }
    const course = get('CATEGORIES') || get('LOCATION') || guessCourse(desc);
    return {
      uid: get('UID') || (get('SUMMARY') + '|' + start.value),
      title: get('SUMMARY') || 'Untitled assignment',
      description: desc.replace(/https?:\/\/[^\s<>"]+/g, '').trim(),
      url,
      course,
      due: when.date.toISOString(),
      allDay: when.allDay,
    };
  }).filter(Boolean);
};

// Schoology feeds mark plain calendar events with /event/ links.
PG.isSchoologyEvent = function (item) {
  return /\/event\//.test(item.url || '');
};

function findValueColon(line) {
  // The first colon that is not inside a quoted parameter value.
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') q = !q;
    else if (ch === ':' && !q) return i;
  }
  return -1;
}

function unescapeText(s) {
  return s.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}

function guessCourse(desc) {
  const m = desc.match(/(?:Course|Class|Section)\s*:\s*([^\n]+)/i);
  return m ? m[1].trim() : '';
}

function parseDate(value, params) {
  const v = value.trim();
  // All-day: 20261206. Treat it as due at 11:59 PM local time that day.
  let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m || (params && params.VALUE === 'DATE')) {
    m = m || v.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!m) return null;
    return { date: new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 0), allDay: true };
  }
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) return null;
  const [, Y, Mo, D, h, mi, s, z] = m;
  if (z) return { date: new Date(Date.UTC(+Y, +Mo - 1, +D, +h, +mi, +(s || 0))), allDay: false };
  // TZID times and floating times: read them as the browser's local time.
  // A Schoology feed uses the school's time zone, which is normally yours too.
  return { date: new Date(+Y, +Mo - 1, +D, +h, +mi, +(s || 0)), allDay: false };
}
