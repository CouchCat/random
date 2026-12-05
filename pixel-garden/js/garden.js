// Main garden page: draws the plots, syncs the feed, harvests plants, queues cutscenes.
(function () {
  const COLS = 6, CELL_W = 26, CELL_H = 36, TOP = 46, SIDE = 7;
  const state = PG.load();
  let selected = null;
  let hover = null;
  let layout = [];
  let cutsceneBusy = false;
  const effects = [];
  const clouds = [{ x: 10, y: 8, w: 18 }, { x: 80, y: 14, w: 24 }, { x: 140, y: 6, w: 14 }];

  const $ = s => document.querySelector(s);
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
    if (location.protocol.startsWith('http')) tries.push('/proxy?url=' + encodeURIComponent(url));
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
      status('Could not read the feed (' + e.message + '). Open the garden with start-garden.bat so it can fetch Schoology, or download the .ics file and use Upload.', true);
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
  function resize() {
    const n = visiblePlants().length;
    const rows = Math.max(2, Math.ceil(n / COLS));
    const w = SIDE * 2 + COLS * CELL_W;
    const h = TOP + rows * CELL_H + 8;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  function skyColors(hour) {
    if (hour >= 20 || hour < 6) return ['#0e1030', '#16194a', '#1f2460', '#2a3178'];
    if (hour < 8) return ['#f4a26b', '#f7c08a', '#fadca8', '#fdeec8'];
    if (hour >= 17) return ['#4a3b8f', '#8a4f9e', '#d9705e', '#f2a65a'];
    return ['#5fb4f0', '#79c3f3', '#95d2f6', '#b5e1f8'];
  }

  function drawBackground(now, t) {
    const hour = now.getHours();
    const night = hour >= 20 || hour < 6;
    const sky = skyColors(hour);
    sky.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 8, canvas.width, 8); });
    ctx.fillStyle = sky[3]; ctx.fillRect(0, 32, canvas.width, 6);
    // Sun or moon
    ctx.fillStyle = night ? '#f4f0d0' : '#ffe066';
    const sx = canvas.width - 26, sy = 6;
    ctx.fillRect(sx + 2, sy, 6, 10); ctx.fillRect(sx, sy + 2, 10, 6);
    if (night) {
      ctx.fillStyle = sky[0]; ctx.fillRect(sx + 5, sy + 1, 4, 6);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 18; i++) {
        if ((Math.floor(t * 2) + i) % 7 === 0) continue;
        ctx.fillRect((i * 37) % canvas.width, (i * 11) % 28, 1, 1);
      }
    } else {
      ctx.fillStyle = '#ffffff';
      for (const c of clouds) {
        const x = Math.round((c.x + t * 2) % (canvas.width + 40)) - 20;
        ctx.fillRect(x, c.y, c.w, 3); ctx.fillRect(x + 3, c.y - 2, c.w - 8, 2); ctx.fillRect(x + 2, c.y + 3, c.w - 4, 1);
      }
    }
    // Hills
    ctx.fillStyle = night ? '#1d3b2a' : '#5aa85a';
    for (let x = 0; x < canvas.width; x++) {
      const h = 4 + Math.round(3 * Math.sin(x / 13) + 2 * Math.sin(x / 5.3));
      ctx.fillRect(x, 38 - h, 1, h);
    }
    // Grass field
    ctx.fillStyle = night ? '#234d2c' : '#4caf50'; ctx.fillRect(0, 38, canvas.width, canvas.height - 38);
    ctx.fillStyle = night ? '#1b3d22' : '#3e9443';
    for (let y = 40; y < canvas.height; y += 4) for (let x = (y * 7) % 9; x < canvas.width; x += 9) ctx.fillRect(x, y, 1, 2);
    // Fence
    ctx.fillStyle = '#c99a5b';
    ctx.fillRect(0, 34, canvas.width, 1); ctx.fillRect(0, 38, canvas.width, 1);
    for (let x = 2; x < canvas.width; x += 8) { ctx.fillRect(x, 31, 2, 10); }
    ctx.fillStyle = '#8f6a3a';
    for (let x = 2; x < canvas.width; x += 8) { ctx.fillRect(x + 1, 32, 1, 9); }
  }

  function drawPlot(p, i, now, t) {
    const col = i % COLS, row = Math.floor(i / COLS);
    const x = SIDE + col * CELL_W, y = TOP + row * CELL_H;
    const soilY = y + CELL_H - 8;
    layout.push({ uid: p.uid, x, y, w: CELL_W, h: CELL_H });

    // Selection frame
    if (selected === p.uid || hover === p.uid) {
      ctx.fillStyle = selected === p.uid ? '#ffe066' : 'rgba(255,255,255,0.6)';
      const c = [[x, y], [x + CELL_W - 3, y], [x, y + CELL_H - 3], [x + CELL_W - 3, y + CELL_H - 3]];
      for (const [cx, cy] of c) { ctx.fillRect(cx, cy, 3, 1); ctx.fillRect(cx, cy, 1, 3); ctx.fillRect(cx + 2, cy, 1, 3); ctx.fillRect(cx, cy + 2, 3, 1); }
    }

    // Soil bed
    ctx.fillStyle = '#4a2c18'; ctx.fillRect(x + 3, soilY, CELL_W - 6, 5);
    ctx.fillStyle = '#6b4226'; ctx.fillRect(x + 3, soilY, CELL_W - 6, 1);
    ctx.fillStyle = '#3a2010';
    for (let k = 0; k < 4; k++) ctx.fillRect(x + 5 + k * 5, soilY + 2 + (k % 2), 2, 1);

    const px = x + (CELL_W - PG.W) / 2;
    if (p.status === 'exploded') {
      ctx.fillStyle = '#1b1b2a'; ctx.fillRect(x + 5, soilY - 1, CELL_W - 10, 3);
      PG.drawSprite(ctx, PG.STUMP, px, soilY + 1);
      // Rising smoke
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.6 + k / 3 + i * 0.13) % 1;
        ctx.fillStyle = 'rgba(80,80,90,' + (0.7 - ph * 0.7) + ')';
        const s = 1 + Math.floor(ph * 3);
        ctx.fillRect(px + 8 + Math.round(Math.sin(ph * 6 + k) * 2), soilY - 8 - Math.round(ph * 16), s, s);
      }
      // Red warning sign
      drawSign(x + CELL_W - 7, soilY - 7, '#e0393e');
      return;
    }

    const stage = PG.stage(p, now);
    const sway = stage >= 2 && Math.floor(t * 1.2 + i * 0.7) % 2 === 0 ? 1 : 0;
    PG.drawSprite(ctx, PG.spriteFor(p.species, stage), px, soilY + 1, { sway });

    const hoursLeft = (new Date(p.due) - now) / 3600000;
    if (stage === 4) {
      // Sparkles on a plant in full bloom
      ctx.fillStyle = '#fff7b0';
      const k = Math.floor(t * 3 + i) % 4;
      const spots = [[2, 6], [13, 3], [4, 14], [12, 12]];
      ctx.fillRect(px + spots[k][0], soilY - 22 + spots[k][1], 1, 1);
    }
    if (hoursLeft < 24) drawSign(x + CELL_W - 7, soilY - 7, Math.floor(t * 3) % 2 ? '#f7d046' : '#f07c2a');
  }

  function drawSign(x, y, color) {
    ctx.fillStyle = '#6b4226'; ctx.fillRect(x + 2, y + 4, 1, 4);
    ctx.fillStyle = color; ctx.fillRect(x, y - 1, 5, 6);
    ctx.fillStyle = '#1b1b2a'; ctx.fillRect(x + 2, y, 1, 2); ctx.fillRect(x + 2, y + 3, 1, 1);
  }

  function drawEffects(t) {
    for (const e of effects) {
      const age = t - e.start;
      if (age > 1.4) { e.done = true; continue; }
      const rise = Math.round(age * 18);
      ctx.globalAlpha = Math.max(0, 1 - age / 1.4);
      PG.drawSprite(ctx, PG.spriteFor(e.species, 4), e.x, e.y - rise);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(e.x + 6, e.y - 30 - rise, 1, 3); ctx.fillRect(e.x + 5, e.y - 29 - rise, 3, 1);
      ctx.fillRect(e.x + 9, e.y - 30 - rise, 1, 3);
      ctx.globalAlpha = 1;
    }
    for (let i = effects.length - 1; i >= 0; i--) if (effects[i].done) effects.splice(i, 1);
  }

  function drawEmpty() {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(SIDE + 20, TOP + 20, canvas.width - SIDE * 2 - 40, 20);
  }

  function loop(ms) {
    const t = ms / 1000;
    const now = new Date();
    resize();
    ctx.imageSmoothingEnabled = false;
    layout = [];
    drawBackground(now, t);
    const plants = visiblePlants();
    plants.forEach((p, i) => drawPlot(p, i, now, t));
    if (!plants.length) drawEmpty();
    drawEffects(t);
    $('#empty-hint').classList.toggle('hidden', plants.length > 0);
    requestAnimationFrame(loop);
  }

  // ---------- pointer ----------
  function hit(ev) {
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left) * canvas.width / r.width;
    const y = (ev.clientY - r.top) * canvas.height / r.height;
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
    const harvested = Object.values(state.plants).filter(p => p.status === 'harvested').length;
    $('#basket').textContent = harvested;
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
      effects.push({ species: p.species, x: cell.x + (CELL_W - PG.W) / 2, y: cell.y + CELL_H - 7, start: performance.now() / 1000 });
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
