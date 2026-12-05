// Saved state lives in this browser's localStorage. Back it up from the log page.
window.PG = window.PG || {};

const KEY = 'pixelGarden.v1';
const DAY = 86400000;

PG.GROW_DAYS = 14; // a seed is planted 14 days before the due date and blooms on it

PG.load = function () {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.plants) return Object.assign(PG.emptyState(), s);
  } catch (e) { /* fall through */ }
  return PG.emptyState();
};

PG.emptyState = function () {
  return { icalUrl: '', skipEvents: true, settingsAt: null, firstSync: null, lastSync: null, plants: {}, log: [] };
};

PG.save = function (state) {
  localStorage.setItem(KEY, JSON.stringify(state));
};

// Fold another copy of the garden (from another device) into this one, in place.
// Each plant keeps whichever version changed last; logs are combined without duplicates.
PG.mergeStates = function (local, remote) {
  if (!remote || !remote.plants) return local;
  const rank = { harvested: 3, exploded: 2, removed: 1, growing: 0 };
  for (const [uid, rp] of Object.entries(remote.plants)) {
    const lp = local.plants[uid];
    if (!lp) { local.plants[uid] = rp; continue; }
    const lt = lp.changedAt || '', rt = rp.changedAt || '';
    if (rt > lt || (rt === lt && (rank[rp.status] || 0) > (rank[lp.status] || 0))) local.plants[uid] = rp;
  }
  const keyOf = e => e.type + '|' + e.uid + '|' + (e.type === 'explosion' ? e.due : '');
  const seen = new Set(local.log.map(keyOf));
  for (const e of remote.log || []) if (!seen.has(keyOf(e))) { local.log.push(e); seen.add(keyOf(e)); }
  local.log.sort((a, b) => new Date(a.at) - new Date(b.at));
  if ((remote.settingsAt || '') > (local.settingsAt || '') || (!local.icalUrl && remote.icalUrl)) {
    local.icalUrl = remote.icalUrl; local.skipEvents = remote.skipEvents; local.settingsAt = remote.settingsAt;
  }
  const pick = (a, b, f) => (!a ? b : !b ? a : f(a, b));
  local.firstSync = pick(local.firstSync, remote.firstSync, (a, b) => (a < b ? a : b));
  local.lastSync = pick(local.lastSync, remote.lastSync, (a, b) => (a > b ? a : b));
  return local;
};

// Stable "random" species from the assignment id, so a plant never changes kind.
PG.pickSpecies = function (uid) {
  let h = 2166136261;
  for (let i = 0; i < uid.length; i++) { h ^= uid.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % PG.SPECIES.length;
};

// 0..1 growth, reaching 1 exactly at the due date.
PG.growth = function (plant, now) {
  const left = (new Date(plant.due) - now) / DAY;
  return Math.max(0, Math.min(1, 1 - left / PG.GROW_DAYS));
};

PG.stage = function (plant, now) {
  const left = (new Date(plant.due) - now) / DAY;
  if (left > 10) return 0;
  if (left > 7) return 1;
  if (left > 3) return 2;
  if (left > 1) return 3;
  return 4;
};

PG.isLate = function (plant, now) {
  return plant.status === 'growing' && new Date(plant.due) < now;
};

// Merge a list of feed items into the garden. Returns a summary for the status line.
PG.mergeFeed = function (state, items, source) {
  const now = new Date();
  if (!state.firstSync) state.firstSync = now.toISOString();
  const cutoff = new Date(state.firstSync);
  const seen = new Set();
  const sum = { planted: 0, updated: 0, skippedPast: 0, skippedEvents: 0, revived: 0 };

  for (const it of items) {
    if (state.skipEvents && PG.isSchoologyEvent(it)) { sum.skippedEvents++; continue; }
    seen.add(it.uid);
    const existing = state.plants[it.uid];
    if (existing) {
      if (existing.status === 'removed') { existing.status = 'growing'; existing.changedAt = now.toISOString(); }
      const changed = existing.due !== it.due || existing.title !== it.title;
      Object.assign(existing, {
        title: it.title, due: it.due, allDay: it.allDay,
        url: it.url || existing.url, description: it.description,
        course: existing.courseEdited ? existing.course : (it.course || existing.course),
      });
      // A teacher pushed the date back after the plant blew up: grow it again.
      if (existing.status === 'exploded' && new Date(it.due) > now) {
        existing.status = 'growing';
        existing.explodedAt = null;
        existing.changedAt = now.toISOString();
        sum.revived++;
      }
      if (changed) { sum.updated++; existing.changedAt = now.toISOString(); }
      continue;
    }
    // Work that was already overdue before your first sync is not planted.
    if (new Date(it.due) < cutoff) { sum.skippedPast++; continue; }
    state.plants[it.uid] = Object.assign({}, it, {
      species: PG.pickSpecies(it.uid),
      firstSeen: now.toISOString(),
      status: 'growing',
      source,
      changedAt: now.toISOString(),
    });
    sum.planted++;
  }

  // Assignments the teacher deleted leave the garden quietly.
  if (source === 'ical') {
    for (const p of Object.values(state.plants)) {
      if (p.source === 'ical' && p.status === 'growing' && !seen.has(p.uid)) { p.status = 'removed'; p.changedAt = now.toISOString(); }
    }
  }
  state.lastSync = now.toISOString();
  return sum;
};

PG.addManual = function (state, title, dueISO, course) {
  const uid = 'manual-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  state.plants[uid] = {
    uid, title, due: dueISO, allDay: false, url: '', description: '', course: course || '',
    species: PG.pickSpecies(uid), firstSeen: new Date().toISOString(), status: 'growing', source: 'manual', changedAt: new Date().toISOString(),
  };
  return state.plants[uid];
};

PG.harvest = function (state, uid) {
  const p = state.plants[uid];
  if (!p || p.status === 'harvested') return;
  const now = new Date();
  const late = new Date(p.due) < now;
  p.status = 'harvested';
  p.harvestedAt = now.toISOString();
  p.changedAt = p.harvestedAt;
  state.log.push({
    type: 'harvest', uid, title: p.title, course: p.course || '', due: p.due,
    at: p.harvestedAt, late, exploded: !!p.explodedAt, species: p.species,
  });
};

PG.explode = function (state, uid) {
  const p = state.plants[uid];
  if (!p) return;
  p.status = 'exploded';
  p.explodedAt = new Date().toISOString();
  p.changedAt = p.explodedAt;
  state.log.push({ type: 'explosion', uid, title: p.title, course: p.course || '', due: p.due, at: p.explodedAt, species: p.species });
};

PG.fmtDue = function (iso, allDay) {
  const d = new Date(iso);
  const opts = { weekday: 'short', month: 'short', day: 'numeric' };
  if (!allDay) Object.assign(opts, { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleString(undefined, opts);
};

PG.fmtLeft = function (iso, now) {
  const ms = new Date(iso) - now;
  const abs = Math.abs(ms);
  let txt;
  if (abs < 3600000) txt = Math.max(1, Math.round(abs / 60000)) + ' min';
  else if (abs < DAY) txt = Math.round(abs / 3600000) + ' hr';
  else { const d = Math.round(abs / DAY); txt = d + (d === 1 ? ' day' : ' days'); }
  return ms >= 0 ? txt + ' left' : txt + ' late';
};
