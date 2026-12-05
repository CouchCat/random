// Main garden page: draws the plots, syncs the feed, harvests plants, queues cutscenes.
(function () {
  const state = PG.load();
  let selected = null;
  let hover = null;
  let layout = [];
  let cutsceneBusy = false;
  const effects = [];

  const $ = s => document.querySelector(s);
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const canvas = $('#garden');
  const ctx = canvas.getContext('2d');
  const tip = $('#tip');

  // ---------- data ----------
  function visiblePlants() {
    return Object.values(state.plants)
      .filter(p => p.status === 'growing' || p.status === 'exploded')
      .sort((a, b) => new Date(a.due) - new Date(b.due));
  }

  function persist() { PG.save(state); renderSide(); }

  function status(msg, bad) {
    const el = $('#status');
    el.textContent = msg;
    el.classList.toggle('bad', !!bad);
  }

  async function fetchFeed(url) {
    url = url.trim().replace(/^webcal:\/\//i, 'https://');
    const tries = [];
    // serve.py (start-garden.bat) runs a small fetcher on your own computer.
    if (LOCAL) tries.push('/proxy?url=' + encodeURIComponent(url));
    tries.push(url);
    let lastErr;
    for (const u of tries) {
      try {
        const r = await fetch(u, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const txt = await r.text();
        if (!txt.includes('BEGIN:VCALENDAR')) throw new Error('That link did not return a calendar');
        return txt;
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  async function sync(quiet) {
    if (!state.icalUrl) { if (!quiet) status('Paste your Schoology calendar link first.', true); return; }
    if (!quiet) status('Fetching your calendar...');
    try {
      const text = await fetchFeed(state.icalUrl);
      const sum = PG.mergeFeed(state, PG.parseICal(text), 'ical');
      persist();
      status(summaryText(sum));
      checkLate();
    } catch (e) {
      status(LOCAL
        ? 'Could not read the feed (' + e.message + '). Check the link, or download the .ics file and use Upload.'
        : 'Schoology does not let websites read its calendar link directly, so this web version cannot sync on its own. For automatic syncing, run start-garden.bat on your computer. Or download the .ics here and press UPLOAD .ICS: ', true);
      if (!LOCAL) {
        const a = document.createElement('a');
        a.href = state.icalUrl.trim().replace(/^webcal:\/\//i, 'https://');
        a.target = '_blank'; a.rel = 'noopener';
        a.textContent = 'Download my .ics';
        $('#status').appendChild(a);
      }
    }
  }

  function summaryText(sum) {
    const bits = [`Synced. ${sum.planted} new seed${sum.planted === 1 ? '' : 's'} planted`];
    if (sum.updated) bits.push(`${sum.updated} updated`);
    if (sum.revived) bits.push(`${sum.revived} revived after a due date moved`);
    if (sum.skippedPast) bits.push(`${sum.skippedPast} already past due before your first sync (not planted)`);
    if (sum.skippedEvents) bits.push(`${sum.skippedEvents} calendar events skipped`);
    return bits.join(', ') + '.';
  }

  // ---------- late check + cutscenes ----------
  async function checkLate() {
    if (cutsceneBusy) return;
    const now = new Date();
    const due = Object.values(state.plants).filter(p => PG.isLate(p, now))
      .sort((a, b) => new Date(a.due) - new Date(b.due));
    if (!due.length) { document.title = 'Pixel Garden'; return; }
    if (document.visibilityState !== 'visible') { blinkTitle(); return; }
    cutsceneBusy = true;
    for (const p of due) {
      await PG.playCutscene(p);
      PG.explode(state, p.uid);
      persist();
    }
    cutsceneBusy = false;
    document.title = 'Pixel Garden';
  }

  let blinkTimer = null;
  function blinkTitle() {
    if (blinkTimer) return;
    let on = false;
    blinkTimer = setInterval(() => {
      if (document.visibilityState === 'visible') { clearInterval(blinkTimer); blinkTimer = null; document.title = 'Pixel Garden'; return; }
      on = !on;
      document.title = on ? '!! PLANT ABOUT TO BLOW !!' : 'Pixel Garden';
    }, 900);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkLate(); });

  // ---------- drawing ----------
  const L = PG.LAYOUT;
  let scene = null;

  // Paint the static scenery once per garden size; only plants and effects redraw each frame.
  function ensureScene() {
    const rows = PG.rows(Math.max(visiblePlants().length, L.MIN_SLOTS));
    if (scene && scene.rows === rows) return;
    const W = L.W, H = PG.worldH(rows);
    canvas.width = W; canvas.height = H;
    const bg = document.createElement('canvas');
    bg.width = W; bg.height = H;
    const spec = PG.gardenSpec(rows);
    const fixtures = PG.paintScenery(bg.getContext('2d'), W, H, spec);
    scene = { rows, W, H, bg, spec, fixtures };
    fitCanvas();
  }

  // Scale by whole numbers when there is room, so every pixel stays the same size.
  function fitCanvas() {
    const avail = canvas.parentElement.clientWidth - 12;
    let s = avail / canvas.width;
    if (s >= 2) s = Math.floor(s);
    canvas.style.width = Math.floor(canvas.width * s) + 'px';
    canvas.style.height = Math.floor(canvas.height * s) + 'px';
  }
  window.addEventListener('resize', () => { if (scene) fitCanvas(); });

  function drawPlot(p, pos, i, now, t) {
    const bx = pos.x, by = pos.y;
    const sel = selected === p.uid, hov = hover === p.uid;
    layout.push({ uid: p.uid, x: bx - 3, y: by - 26, w: L.BW + 6, h: 26 + L.BD + L.FH + 4 });
    const highlight = sel ? '#ffe066' : hov ? 'rgba(255,255,255,0.75)' : null;
    if (p.status === 'exploded') {
      PG.drawBed(ctx, bx, by, { charred: true, t, highlight });
      PG.drawSprite(ctx, PG.STUMP, bx + 9, by + 10);
      PG.drawSmoke(ctx, bx + 16, by + 3, t, i);
      PG.drawSign(ctx, bx, by, '#e0393e');
      if (sel) arrowAt = { x: bx + 17, y: by - 16 };
      return;
    }
    const stage = PG.stage(p, now);
    PG.drawBed(ctx, bx, by, { highlight });
    const sway = stage >= 2 && Math.floor(t * 1.2 + i * 0.7) % 2 === 0 ? 1 : 0;
    PG.drawBedPlant(ctx, bx, by, p.species, stage, { sway, t, i, look: sel || hov ? 'gold' : 'dark' });
    if ((new Date(p.due) - now) < 86400000) PG.drawSign(ctx, bx, by, Math.floor(t * 3) % 2 ? '#f7d046' : '#f07c2a');
    if (sel) arrowAt = { x: bx + 17, y: by + 8 - PG.spriteFor(p.species, stage).length - 8 };
  }

  let arrowAt = null;

  function drawEffects(t) {
    for (const e of effects) {
      const age = t - e.start;
      if (age > 1.4) { e.done = true; continue; }
      const rise = Math.round(age * 18);
      ctx.globalAlpha = Math.max(0, 1 - age / 1.4);
      PG.drawSprite(ctx, PG.spriteFor(e.species, 4), e.x, e.y - rise);
      ctx.fillStyle = '#ffe066';
      for (const [dx, dy] of [[3, -27], [13, -25], [8, -31]]) {
        ctx.fillRect(e.x + dx, e.y + dy - rise, 1, 3); ctx.fillRect(e.x + dx - 1, e.y + dy + 1 - rise, 3, 1);
      }
      ctx.globalAlpha = 1;
    }
    for (let i = effects.length - 1; i >= 0; i--) if (effects[i].done) effects.splice(i, 1);
  }

  function loop(ms) {
    const t = ms / 1000;
    const now = new Date();
    const hour = now.getHours();
    ensureScene();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(scene.bg, 0, 0);
    PG.drawSceneFx(ctx, scene, t, hour);
    layout = [];
    arrowAt = null;
    const plants = visiblePlants();
    const slots = scene.rows * L.COLS;
    for (let i = 0; i < slots; i++) {
      const pos = PG.bedPos(i);
      if (plants[i]) drawPlot(plants[i], pos, i, now, t);
      else PG.drawBed(ctx, pos.x, pos.y);
    }
    drawEffects(t);
    PG.drawLighting(ctx, scene, hour, t);
    if (arrowAt) PG.drawArrow(ctx, arrowAt.x, arrowAt.y + Math.round(Math.abs(Math.sin(t * 4)) * -2));
    $('#empty-hint').classList.toggle('hidden', plants.length > 0);
    requestAnimationFrame(loop);
  }

  // ---------- pointer ----------
  function hit(ev) {
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left - canvas.clientLeft) * canvas.width / canvas.clientWidth;
    const y = (ev.clientY - r.top - canvas.clientTop) * canvas.height / canvas.clientHeight;
    return layout.find(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
  }
  canvas.addEventListener('mousemove', ev => {
    const c = hit(ev);
    hover = c ? c.uid : null;
    canvas.style.cursor = c ? 'pointer' : 'default';
    if (c) {
      const p = state.plants[c.uid];
      const now = new Date();
      tip.innerHTML = '';
      const strong = document.createElement('strong'); strong.textContent = p.title; tip.appendChild(strong);
      const line = document.createElement('div');
      line.textContent = p.status === 'exploded' ? 'EXPLODED. Was due ' + PG.fmtDue(p.due, p.allDay) : PG.fmtLeft(p.due, now) + ' · ' + PG.STAGE_NAMES[PG.stage(p, now)];
      tip.appendChild(line);
      tip.style.left = (ev.clientX + 14) + 'px';
      tip.style.top = (ev.clientY + 14) + 'px';
      tip.classList.remove('hidden');
    } else tip.classList.add('hidden');
  });
  canvas.addEventListener('mouseleave', () => { hover = null; tip.classList.add('hidden'); });
  canvas.addEventListener('click', ev => {
    const c = hit(ev);
    selected = c ? c.uid : null;
    renderSide();
  });

  // ---------- side panels ----------
  function renderSide() {
    renderInfo();
    renderList();
    $('#ical').value = state.icalUrl || '';
    $('#skip-events').checked = !!state.skipEvents;
    $('#last-sync').textContent = state.lastSync ? 'Last sync: ' + new Date(state.lastSync).toLocaleString() : 'Never synced';
    const all = Object.values(state.plants);
    const harvested = all.filter(p => p.status === 'harvested').length;
    $('#basket').textContent = harvested;
    const now = new Date();
    const growing = all.filter(p => p.status === 'growing');
    const soon = growing.filter(p => new Date(p.due) - now < 86400000).length;
    const week = growing.filter(p => new Date(p.due) - now < 7 * 86400000).length;
    const boom = all.filter(p => p.status === 'exploded').length;
    const chips = [['', growing.length, 'growing'], ['warn', soon, 'due within a day'], ['', week, 'due this week'], ['', harvested, 'harvested']];
    if (boom) chips.push(['bad', boom, 'exploded']);
    const box = $('#chips');
    box.innerHTML = '';
    for (const [cls, n, label] of chips) {
      const c = document.createElement('span'); c.className = 'chip ' + cls;
      const b = document.createElement('b'); b.textContent = n;
      c.append(b, document.createTextNode(label));
      box.appendChild(c);
    }
  }

  function renderInfo() {
    const box = $('#info');
    const p = selected && state.plants[selected];
    box.innerHTML = '';
    if (!p || (p.status !== 'growing' && p.status !== 'exploded')) {
      box.innerHTML = '<p class="muted">Click a plant to see its assignment.</p>';
      return;
    }
    const now = new Date();
    const head = document.createElement('div'); head.className = 'info-head';
    head.appendChild(PG.iconCanvas(p.species, 3, p.status === 'exploded' ? 4 : PG.stage(p, now)));
    const meta = document.createElement('div');
    const h = document.createElement('h3'); h.textContent = p.title; meta.appendChild(h);
    const sp = document.createElement('div'); sp.className = 'muted';
    sp.textContent = PG.SPECIES[p.species].name + (p.status === 'exploded' ? ' · exploded' : ' · ' + PG.STAGE_NAMES[PG.stage(p, now)]);
    meta.appendChild(sp);
    head.appendChild(meta); box.appendChild(head);

    const due = document.createElement('p');
    due.innerHTML = '<b>Due:</b> ';
    due.appendChild(document.createTextNode(PG.fmtDue(p.due, p.allDay) + ' (' + PG.fmtLeft(p.due, now) + ')'));
    box.appendChild(due);

    if (p.status === 'growing') {
      const bar = document.createElement('div'); bar.className = 'bar';
      const fill = document.createElement('div'); fill.style.width = Math.round(PG.growth(p, now) * 100) + '%';
      bar.appendChild(fill); box.appendChild(bar);
    }

    const course = document.createElement('p');
    course.innerHTML = '<b>Class:</b> ';
    const ci = document.createElement('input'); ci.value = p.course || ''; ci.placeholder = 'add a class name';
    ci.addEventListener('change', () => { p.course = ci.value.trim(); p.courseEdited = true; persist(); });
    course.appendChild(ci); box.appendChild(course);

    if (p.description) {
      const d = document.createElement('p'); d.className = 'desc'; d.textContent = p.description.slice(0, 400); box.appendChild(d);
    }
    const actions = document.createElement('div'); actions.className = 'actions';
    if (p.url) {
      const a = document.createElement('a'); a.href = p.url; a.target = '_blank'; a.rel = 'noopener';
      a.className = 'pixel-btn'; a.textContent = 'OPEN IN SCHOOLOGY'; actions.appendChild(a);
    }
    const hv = document.createElement('button'); hv.className = 'pixel-btn good';
    hv.textContent = p.status === 'exploded' ? 'TURNED IN LATE: CLEAR IT' : 'DONE! HARVEST';
    hv.addEventListener('click', () => doHarvest(p.uid));
    actions.appendChild(hv);
    box.appendChild(actions);
  }

  function doHarvest(uid) {
    const p = state.plants[uid];
    const cell = layout.find(c => c.uid === uid);
    if (cell && p.status === 'growing') {
      effects.push({ species: p.species, x: cell.x + 3 + 9, y: cell.y + 26 + 8, start: performance.now() / 1000 });
      chime();
    }
    const wasExploded = p.status === 'exploded';
    PG.harvest(state, uid);
    selected = null;
    persist();
    status(wasExploded ? `Cleared the crater. "${p.title}" is logged as turned in late.` : `Harvested "${p.title}" into your collection.`);
  }

  function chime() {
    try {
      const a = new (window.AudioContext || window.webkitAudioContext)();
      [523, 659, 784, 1047].forEach((f, i) => {
        const o = a.createOscillator(), g = a.createGain();
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.05, a.currentTime + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + i * 0.08 + 0.15);
        o.connect(g).connect(a.destination); o.start(a.currentTime + i * 0.08); o.stop(a.currentTime + i * 0.08 + 0.16);
      });
    } catch (e) { /* no sound */ }
  }

  function renderList() {
    const ul = $('#upcoming');
    ul.innerHTML = '';
    const now = new Date();
    for (const p of visiblePlants()) {
      const li = document.createElement('li');
      if (p.uid === selected) li.classList.add('sel');
      if (p.status === 'exploded') li.classList.add('late');
      li.appendChild(PG.iconCanvas(p.species, 1, p.status === 'exploded' ? 4 : PG.stage(p, now)));
      const s = document.createElement('span'); s.className = 'grow';
      s.textContent = p.title;
      const d = document.createElement('span'); d.className = 'when';
      d.textContent = p.status === 'exploded' ? 'BOOM' : PG.fmtLeft(p.due, now);
      li.append(s, d);
      li.addEventListener('click', () => { selected = p.uid; renderSide(); });
      ul.appendChild(li);
    }
    if (!ul.children.length) ul.innerHTML = '<li class="muted">Nothing planted yet.</li>';
  }

  // ---------- controls ----------
  $('#sync-form').addEventListener('submit', ev => {
    ev.preventDefault();
    state.icalUrl = $('#ical').value.trim();
    state.skipEvents = $('#skip-events').checked;
    PG.save(state);
    sync();
  });

  $('#ics-file').addEventListener('change', async ev => {
    const f = ev.target.files[0];
    if (!f) return;
    const text = await f.text();
    if (!text.includes('BEGIN:VCALENDAR')) { status('That file is not a calendar (.ics) file.', true); return; }
    state.skipEvents = $('#skip-events').checked;
    const sum = PG.mergeFeed(state, PG.parseICal(text), 'file');
    persist();
    status(summaryText(sum));
    ev.target.value = '';
    checkLate();
  });

  $('#manual-form').addEventListener('submit', ev => {
    ev.preventDefault();
    const title = $('#m-title').value.trim();
    const due = $('#m-due').value;
    if (!title || !due) return;
    const p = PG.addManual(state, title, new Date(due).toISOString(), $('#m-course').value.trim());
    selected = p.uid;
    ev.target.reset();
    persist();
    status(`Planted a ${PG.SPECIES[p.species].name.toLowerCase()} for "${title}".`);
    checkLate();
  });

  window.addEventListener('resize', () => tip.classList.add('hidden'));

  // ---------- start ----------
  $('.top h1').prepend(PG.iconCanvas(0, 2));
  renderSide();
  requestAnimationFrame(loop);
  if (state.icalUrl) sync(true);
  checkLate();
  setInterval(checkLate, 30000);
  setInterval(() => sync(true), 30 * 60000);
  setInterval(renderSide, 60000);

  // Expose for testing in the console.
  window.PG.state = state;
})();
