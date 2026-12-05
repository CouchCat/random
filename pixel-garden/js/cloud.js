// Sync across devices through a small Google Apps Script in your own Google account.
// The script URL and a secret key are kept in this browser; open the "another device" link
// on a phone or second computer to connect it to the same garden.
window.PG = window.PG || {};

(function () {
  const CFG = 'pixelGarden.cloud';
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(CFG)) || {}; } catch (e) { cfg = {}; }
  const saveCfg = () => localStorage.setItem(CFG, JSON.stringify(cfg));
  let pushTimer = null, pushing = false, again = false, lastState = null;
  const listeners = [];

  function note(msg, bad) {
    cfg.lastMsg = msg; cfg.lastBad = !!bad; saveCfg();
    listeners.forEach(fn => fn(msg, bad));
  }

  async function call(action, extra) {
    const r = await fetch(cfg.url, {
      method: 'POST', redirect: 'follow', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // a "simple" request, so no CORS preflight
      body: JSON.stringify(Object.assign({ key: cfg.key, action }, extra)),
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const txt = await r.text();
    try { return JSON.parse(txt); }
    catch (e) {
      // Google sends a sign-in or error web page instead of the script's answer.
      throw new Error('the script link did not answer with data. Check that the Web app URL ends in /exec, and that the deployment says Execute as: Me and Who has access: Anyone (then Deploy > Manage deployments > New version after any change)');
    }
  }

  function randomKey() {
    const a = new Uint8Array(24);
    crypto.getRandomValues(a);
    return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
  }

  const cloud = PG.cloud = {
    connected: () => !!(cfg.url && cfg.key),
    info: () => Object.assign({}, cfg),
    onNote(fn) { listeners.push(fn); },

    // Pick up a link like ...#connect=<script url>&key=<key> from another device.
    absorbLink() {
      const h = new URLSearchParams(location.hash.slice(1));
      if (!h.get('connect') || !h.get('key')) return false;
      cfg = { url: h.get('connect'), key: h.get('key'), rev: -1 };
      saveCfg();
      history.replaceState(null, '', location.pathname + location.search);
      return true;
    },

    async connect(url, key) {
      url = url.trim();
      if (/\/dev(\?|$)/.test(url)) throw new Error('That is the test link (it ends in /dev). Copy the link ending in /exec from Manage deployments.');
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) throw new Error('That does not look like an Apps Script web app link (it should start with https://script.google.com/macros/s/).');
      const prev = cfg;
      cfg = { url, key: key || randomKey(), rev: -1 };
      try {
        const res = await call('claim');
        if (!res.ok) throw new Error(res.error === 'locked' ? 'This script is already linked to another garden. Use the "another device" link from your first device instead.' : res.error);
        saveCfg();
      } catch (e) { cfg = prev; throw e; }
    },

    disconnect() { cfg = {}; localStorage.removeItem(CFG); },

    linkForAnotherDevice() {
      const base = location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html';
      return base + '#connect=' + encodeURIComponent(cfg.url) + '&key=' + encodeURIComponent(cfg.key);
    },

    // Merge the shared copy into this browser's state (in place). Returns true if anything was read.
    async pull(state) {
      if (!cloud.connected()) return false;
      const res = await call('get');
      if (!res.ok) throw new Error(res.error);
      if (res.state) PG.mergeStates(state, res.state);
      cfg.rev = res.rev; cfg.lastSync = new Date().toISOString(); saveCfg();
      localStorage.setItem('pixelGarden.v1', JSON.stringify(state));
      return true;
    },

    async push(state) {
      if (!cloud.connected()) return;
      for (let tries = 0; tries < 3; tries++) {
        const res = await call('put', { state, baseRev: cfg.rev });
        if (res.ok) { cfg.rev = res.rev; cfg.lastSync = new Date().toISOString(); saveCfg(); note('Synced'); return; }
        if (res.error !== 'conflict') throw new Error(res.error);
        // another device saved first: fold its changes in and try again
        if (res.state) PG.mergeStates(state, res.state);
        cfg.rev = res.rev;
        localStorage.setItem('pixelGarden.v1', JSON.stringify(state));
      }
      throw new Error('kept colliding with another device');
    },

    // Called by PG.save. Waits a moment so a burst of changes goes up as one save.
    schedulePush(state) {
      if (!cloud.connected()) return;
      lastState = state;
      clearTimeout(pushTimer);
      pushTimer = setTimeout(async () => {
        if (pushing) { again = true; return; }
        pushing = true;
        try { await cloud.push(lastState); } catch (e) { note('Could not reach your sync script (' + e.message + '). Changes are kept here and will go up next time.', true); }
        pushing = false;
        if (again) { again = false; cloud.schedulePush(lastState); }
      }, 1500);
    },

    async fetchIcal(url) {
      const res = await call('ical', { url });
      if (!res.ok) throw new Error(res.error);
      return res.text;
    },
  };

  // Every save also goes to the shared copy.
  const save = PG.save;
  PG.save = function (state) {
    save(state);
    cloud.schedulePush(state);
  };
})();
