// The Harvest Grove: every assignment you finished, in full bloom, for good.
// Stone flower beds line a cobbled path from a gazebo down to a fountain, with a koi pond,
// a greenhouse, cherry trees and lanterns around them.
window.PG = window.PG || {};

(function () {
  const G = PG.GROVE = {
    W: 320, TOP: 100, ROW: 42, BOTTOM: 68,
    PER_BED: 5, BED_W: 120, BED_D: 18, BED_F: 5,
    LEFT: 26, RIGHT: 175, PATH_X: 160, MIN_ROWS: 2,
  };
  G.perRow = G.PER_BED * 2;
  G.rows = n => Math.max(G.MIN_ROWS, Math.ceil(n / G.perRow));
  G.height = rows => G.TOP + rows * G.ROW + G.BOTTOM;
  G.rowTop = r => G.TOP + r * G.ROW;
  G.bedTop = r => G.rowTop(r) + 14;
  G.slot = function (i) {
    const r = Math.floor(i / G.perRow), k = i % G.perRow, side = k < G.PER_BED ? 0 : 1, j = k % G.PER_BED;
    const bx = side ? G.RIGHT : G.LEFT;
    return { x: bx + 9 + j * 22, base: G.bedTop(r) + 10, row: r, side, j };
  };

  const px = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const CHERRY = ['#5a2140', '#a3456e', '#d9739b', '#f2a3c0', '#ffd6e4'];
  CHERRY.speckle = true;
  const LUSH = ['#4e9a32', '#5aab3a', '#67ba43', '#76c94e'];
  const POND = { x: 66, y: 66, rx: 37, ry: 14 };
  const HOUSE = { x: 224, w: 66, y: 88 }; // greenhouse: left, width, ground line
  const GAZEBO = { x: 160, y: 88 };

  // ---------- static pieces ----------
  function drawStoneBed(g, x, y, w, rnd) {
    const D = G.BED_D, F = G.BED_F;
    g.fillStyle = 'rgba(20,40,12,0.38)';
    g.fillRect(x + 2, y + D + F, w - 1, 2); g.fillRect(x + w, y + 3, 2, D + F - 1);
    // front wall
    for (let yy = y + D; yy < y + D + F; yy++) {
      const row = yy - y - D;
      for (let xx = x; xx < x + w; xx++) {
        const off = (row >> 1) % 2 ? 3 : 0;
        let c = (xx - x + off) % 6 === 0 || row === 2 ? '#6f6a62' : ((xx - x + off) % 12 < 6 ? '#a9a398' : '#9a948a');
        if (row === F - 1) c = '#5f5a53';
        px(g, xx, yy, c);
      }
    }
    // top border stones
    g.fillStyle = '#bfb9ae'; g.fillRect(x, y, w, D);
    g.fillStyle = '#dcd6ca'; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, D);
    g.fillStyle = '#958f85'; g.fillRect(x + w - 1, y, 1, D);
    for (let xx = x + 5; xx < x + w - 2; xx += 6) { px(g, xx, y + 1, '#8f897f'); px(g, xx, y + D - 2, '#8f897f'); }
    for (let yy = y + 5; yy < y + D - 2; yy += 5) { px(g, x + 1, yy, '#8f897f'); px(g, x + w - 2, yy, '#8f897f'); }
    // rich soil with moss
    g.fillStyle = '#4a2f1c'; g.fillRect(x + 3, y + 3, w - 6, D - 6);
    g.fillStyle = '#2f1d10'; g.fillRect(x + 3, y + 3, w - 6, 1); g.fillRect(x + 3, y + 3, 1, D - 6);
    for (let k = 0; k < w / 3; k++) {
      const sx = x + 4 + Math.floor(rnd() * (w - 8)), sy = y + 4 + Math.floor(rnd() * (D - 8));
      px(g, sx, sy, rnd() < 0.5 ? '#5e3d24' : '#3d6b2a');
    }
    // ivy trailing over the front wall
    for (let xx = x + 2; xx < x + w - 2; xx++) {
      if (rnd() < 0.72) continue;
      const len = 1 + Math.floor(rnd() * 4);
      for (let k = 0; k < len; k++) px(g, xx + (k === 2 ? 1 : 0), y + D - 1 + k, k % 2 ? '#3f8a2e' : '#5fb042');
      if (rnd() < 0.3) px(g, xx, y + D - 1 + len, rnd() < 0.5 ? '#f4f4f0' : '#f29bc0');
    }
  }

  function drawPond(g, rnd) {
    const { x, y, rx, ry } = POND;
    g.fillStyle = 'rgba(20,40,12,0.35)'; PG.blockEllipse(g, x + 2, y + 3, rx + 3, ry + 2);
    // stone rim, lit from the top left
    for (let yy = -ry - 3; yy <= ry + 3; yy++) {
      for (let xx = -rx - 3; xx <= rx + 3; xx++) {
        const o = (xx * xx) / ((rx + 3) * (rx + 3)) + (yy * yy) / ((ry + 3) * (ry + 3));
        const i = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry);
        if (o > 1 || i <= 1) continue;
        const k = PG.hash(Math.floor((xx + 99) / 3), Math.floor((yy + 99) / 2));
        let c = k < 0.33 ? '#a9a398' : k < 0.66 ? '#bdb7ac' : '#cfc9bd';
        if (yy > 0 && xx > -4) c = k < 0.5 ? '#8f897f' : '#a39d93';
        if ((xx + yy) % 4 === 0 && k > 0.8) c = '#6f6a62';
        px(g, x + xx, y + yy, c);
      }
    }
    g.fillStyle = '#5cb3ec'; PG.blockEllipse(g, x, y, rx, ry);
    g.fillStyle = '#459fe2'; PG.blockEllipse(g, x + 1, y + 1, rx - 3, ry - 2);
    g.fillStyle = '#3586d0'; PG.blockEllipse(g, x + 2, y + 2, rx - 11, ry - 5);
    g.fillStyle = '#2d73ba'; PG.blockEllipse(g, x + 3, y + 3, rx - 20, ry - 9);
    // rim shadow on the water
    g.fillStyle = 'rgba(20,50,90,0.35)';
    for (let xx = -rx + 3; xx <= rx - 3; xx++) {
      const yy = -Math.round(ry * Math.sqrt(1 - (xx * xx) / (rx * rx)));
      g.fillRect(x + xx, y + yy, 1, 1);
    }
    // lily pads, some flowering
    const pads = [[-22, -4], [-12, 6], [14, -6], [24, 4], [4, 8], [-28, 6]];
    for (const [dx, dy] of pads) {
      const lx = x + dx, ly = y + dy;
      g.fillStyle = '#2f8a3a'; g.fillRect(lx, ly, 5, 2); g.fillRect(lx + 1, ly - 1, 3, 1); g.fillRect(lx + 1, ly + 2, 3, 1);
      g.fillStyle = '#4fb04a'; g.fillRect(lx + 1, ly, 2, 1);
      px(g, lx + 3, ly, '#1f6b3a');
      if (rnd() < 0.6) { px(g, lx + 2, ly - 1, '#f7b6c8'); px(g, lx + 1, ly - 1, '#f29bc0'); px(g, lx + 2, ly - 2, '#ffe0ea'); }
    }
    // reeds and cattails at both ends
    for (const side of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const rxx = x + side * (rx - 2 - k * 2) + Math.floor(rnd() * 2);
        const base = y + Math.round(ry * 0.4) - Math.floor(rnd() * 4);
        const tall = 4 + Math.floor(rnd() * 5);
        g.fillStyle = k % 2 ? '#3f8a2e' : '#62b445'; g.fillRect(rxx, base - tall, 1, tall);
        if (rnd() < 0.5) { g.fillStyle = '#7a4a24'; g.fillRect(rxx, base - tall - 2, 1, 2); }
      }
    }
  }

  function drawGazebo(g) {
    const cx = GAZEBO.x, fy = GAZEBO.y;
    g.fillStyle = 'rgba(20,40,12,0.35)'; PG.blockEllipse(g, cx + 3, fy + 2, 22, 5);
    // floor
    g.fillStyle = '#9d978e'; PG.blockEllipse(g, cx, fy + 1, 20, 5);
    g.fillStyle = '#d6d0c4'; PG.blockEllipse(g, cx, fy, 19, 4);
    g.fillStyle = '#e8e3d8'; PG.blockEllipse(g, cx - 2, fy - 1, 12, 2);
    // shade under the roof
    g.fillStyle = 'rgba(40,30,30,0.28)'; g.fillRect(cx - 17, fy - 4, 35, 3);
    // posts and railing
    for (const ox of [-17, -7, 5, 15]) {
      g.fillStyle = '#f4f1ea'; g.fillRect(cx + ox, fy - 30, 2, 30);
      g.fillStyle = '#c9c4b8'; g.fillRect(cx + ox + 1, fy - 30, 1, 30);
      g.fillStyle = '#b5afa5'; g.fillRect(cx + ox - 1, fy - 2, 4, 2);
    }
    g.fillStyle = '#ebe6db'; g.fillRect(cx - 17, fy - 10, 34, 1);
    g.fillStyle = '#c9c4b8';
    for (let xx = cx - 16; xx < cx + 16; xx += 2) g.fillRect(xx, fy - 9, 1, 6);
    // dome roof (green copper)
    const top = fy - 58, eave = fy - 31;
    for (let y = top; y <= eave; y++) {
      const r = (y - top) / (eave - top);
      const half = Math.round(3 + 21 * Math.sqrt(r));
      for (let x = cx - half; x <= cx + half; x++) {
        const f = (x - (cx - half)) / (2 * half + 1);
        let c = f < 0.28 ? '#6cc7b5' : f < 0.7 ? '#3e9d8f' : '#2a6e66';
        if ((y - top) % 5 === 4) c = '#2a6e66';
        if (Math.abs(x - cx) % 7 === 0 && f > 0.1 && f < 0.9 && (y - top) % 5 !== 4) c = f < 0.5 ? '#57b3a3' : '#327f75';
        px(g, x, y, c);
      }
    }
    g.fillStyle = '#f4f1ea'; g.fillRect(cx - 25, eave + 1, 51, 2);
    g.fillStyle = '#2a2a33'; g.fillRect(cx - 24, eave + 3, 49, 1);
    // scalloped trim
    for (let x = cx - 24; x <= cx + 24; x += 3) px(g, x, eave + 3, '#f4f1ea');
    // golden finial
    g.fillStyle = '#e09b22'; g.fillRect(cx, top - 5, 1, 5);
    g.fillStyle = '#f7d046'; g.fillRect(cx - 1, top - 4, 3, 2); px(g, cx, top - 7, '#f7d046');
    // hanging flower baskets
    for (const ox of [-20, 20]) {
      g.fillStyle = '#6b4226'; g.fillRect(cx + ox - 1, eave + 6, 3, 2);
      px(g, cx + ox - 1, eave + 5, '#f29bc0'); px(g, cx + ox + 1, eave + 5, '#e0393e'); px(g, cx + ox, eave + 4, '#f7d046');
      px(g, cx + ox - 2, eave + 6, '#5fb042'); px(g, cx + ox + 2, eave + 7, '#5fb042');
    }
    return { lights: Array.from({ length: 9 }, (_, k) => ({ x: cx - 24 + k * 6, y: eave + 4 })) };
  }

  function drawGreenhouse(g) {
    const x0 = HOUSE.x, w = HOUSE.w, gy = HOUSE.y;
    g.fillStyle = 'rgba(20,40,12,0.35)'; g.fillRect(x0 + 3, gy, w, 3);
    // base wall
    g.fillStyle = '#8f5a32'; g.fillRect(x0, gy - 5, w, 5);
    g.fillStyle = '#6b4226'; g.fillRect(x0, gy - 1, w, 1); g.fillRect(x0, gy - 3, w, 1);
    g.fillStyle = '#b07a48'; g.fillRect(x0, gy - 5, w, 1);
    // glass walls with plants inside
    const wt = gy - 27;
    g.fillStyle = '#a7dce8'; g.fillRect(x0, wt, w, 22);
    for (let k = 0; k < 14; k++) {
      const bx = x0 + 3 + ((k * 13) % (w - 6)), by = gy - 7 - (k % 3) * 3;
      g.fillStyle = k % 2 ? '#5bb36b' : '#78c77f'; g.fillRect(bx, by - 3, 4, 4);
      if (k % 3 === 0) px(g, bx + 1, by - 4, '#f29bc0');
      if (k % 4 === 1) px(g, bx + 2, by - 4, '#f7d046');
    }
    g.fillStyle = 'rgba(200,240,250,0.35)'; g.fillRect(x0, wt, w, 22);
    // frames
    g.fillStyle = '#eef3f0';
    for (let x = x0; x <= x0 + w - 1; x += 8) g.fillRect(x, wt, 1, 22);
    g.fillRect(x0 + w - 1, wt, 1, 22); g.fillRect(x0, wt, w, 1); g.fillRect(x0, wt + 11, w, 1);
    // glints
    g.fillStyle = '#ffffff';
    for (let x = x0 + 2; x < x0 + w - 4; x += 16) { px(g, x, wt + 3, '#ffffff'); px(g, x + 1, wt + 2, '#ffffff'); px(g, x + 2, wt + 1 + 0, '#e8fbff'); }
    // door
    const dx = x0 + Math.floor(w / 2) - 4;
    g.fillStyle = '#eef3f0'; g.fillRect(dx, wt + 6, 9, 16);
    g.fillStyle = '#8fcfdc'; g.fillRect(dx + 1, wt + 7, 3, 14); g.fillRect(dx + 5, wt + 7, 3, 14);
    px(g, dx + 4, wt + 14, '#c99a5b');
    // pitched glass roof
    const rt = wt - 16;
    for (let y = rt; y < wt; y++) {
      const inset = Math.round((wt - y) * 0.45);
      g.fillStyle = (y - rt) % 5 === 0 ? '#eef3f0' : '#c4ecf4';
      g.fillRect(x0 - 2 + inset, y, w + 4 - inset * 2, 1);
    }
    g.fillStyle = '#eef3f0';
    for (let x = x0 + 6; x < x0 + w - 4; x += 8) g.fillRect(x, rt + 2, 1, 14);
    g.fillRect(x0 + 5, rt - 1, w - 10, 2);
    g.fillStyle = '#ffffff'; g.fillRect(x0 + 10, rt + 4, 6, 1); g.fillRect(x0 + 12, rt + 6, 6, 1);
    // pots by the door
    for (const ox of [-8, 13]) {
      g.fillStyle = '#c25a14'; g.fillRect(dx + ox, gy - 4, 4, 4);
      g.fillStyle = '#e07a34'; g.fillRect(dx + ox, gy - 4, 4, 1);
      g.fillStyle = '#3a9d4a'; g.fillRect(dx + ox, gy - 7, 4, 3);
      px(g, dx + ox + 1, gy - 8, '#e0393e'); px(g, dx + ox + 3, gy - 7, '#f7d046');
    }
    return { glass: { x: x0, y: wt, w, h: 22 } };
  }

  function drawFountain(g, cx, cy) {
    g.fillStyle = 'rgba(20,40,12,0.3)'; PG.blockEllipse(g, cx + 2, cy + 6, 23, 6);
    // basin wall
    for (let xx = -21; xx <= 21; xx++) {
      const ey = Math.round(7 * Math.sqrt(Math.max(0, 1 - (xx * xx) / (21 * 21))));
      for (let k = 0; k < 4; k++) {
        const c = k === 3 ? '#7d776e' : ((xx + 30 + (k > 1 ? 2 : 0)) % 5 === 0 ? '#7d776e' : (xx < 0 ? '#bdb7ac' : '#a59f95'));
        px(g, cx + xx, cy + ey + k, c);
      }
    }
    g.fillStyle = '#cfc9bd'; PG.blockEllipse(g, cx, cy, 21, 7);
    g.fillStyle = '#e4dfd4'; PG.blockEllipse(g, cx - 1, cy - 1, 19, 5);
    g.fillStyle = '#4aa3e8'; PG.blockEllipse(g, cx, cy, 17, 5);
    g.fillStyle = '#3b8fd6'; PG.blockEllipse(g, cx + 1, cy + 1, 11, 3);
    // pedestal and upper bowl
    g.fillStyle = '#b5afa5'; g.fillRect(cx - 2, cy - 11, 5, 12);
    g.fillStyle = '#e4dfd4'; g.fillRect(cx - 2, cy - 11, 2, 12);
    g.fillStyle = '#cfc9bd'; PG.blockEllipse(g, cx, cy - 12, 7, 2);
    g.fillStyle = '#5cb3ec'; PG.blockEllipse(g, cx, cy - 12, 5, 1);
    g.fillStyle = '#b5afa5'; g.fillRect(cx - 1, cy - 17, 3, 5);
    g.fillStyle = '#e4dfd4'; g.fillRect(cx - 1, cy - 17, 1, 5);
    return { x: cx, top: cy - 18, bowl: cy - 12, base: cy };
  }

  function drawLantern(g, x, y) {
    g.fillStyle = 'rgba(20,40,12,0.35)'; g.fillRect(x, y + 11, 3, 1);
    g.fillStyle = '#2a2a33'; g.fillRect(x + 1, y + 4, 1, 7); g.fillRect(x, y + 10, 3, 1);
    g.fillStyle = '#2a2a33'; g.fillRect(x - 1, y - 1, 5, 1); g.fillRect(x, y - 2, 3, 1);
    g.fillStyle = '#ffd35a'; g.fillRect(x, y, 3, 3);
    g.fillStyle = '#fff2a8'; g.fillRect(x + 1, y + 1, 1, 1);
    g.fillStyle = '#2a2a33'; g.fillRect(x, y + 3, 3, 1);
  }

  function drawBench(g, x, y) {
    g.fillStyle = 'rgba(20,40,12,0.35)'; g.fillRect(x + 1, y + 6, 14, 1);
    g.fillStyle = '#6b4226'; g.fillRect(x + 1, y + 3, 1, 3); g.fillRect(x + 12, y + 3, 1, 3);
    g.fillStyle = '#b07a42'; g.fillRect(x, y, 14, 1); g.fillRect(x, y + 2, 14, 2);
    g.fillStyle = '#8a5a2c'; g.fillRect(x, y + 1, 14, 1); g.fillRect(x, y + 3, 14, 1);
  }

  // ---------- build the static layer ----------
  function buildStatic(W, H, rows, entries) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rnd = PG.rng(4242 + rows);
    const rowsEnd = G.rowTop(rows);
    const fountainY = rowsEnd + 32;

    const paths = [
      { x0: G.PATH_X - 9, x1: G.PATH_X + 9, y0: GAZEBO.y - 2, y1: fountainY + 4, round: 1 },
      { x0: G.PATH_X - 30, x1: G.PATH_X + 30, y0: fountainY - 14, y1: fountainY + 16, round: 14 },
      { x0: G.PATH_X - 24, x1: G.PATH_X + 24, y0: GAZEBO.y - 6, y1: GAZEBO.y + 8, round: 6 },
    ];
    // stepping stones to the pond and the greenhouse
    for (let k = 0; k < 4; k++) {
      paths.push({ x0: 106 + k * 9, x1: 110 + k * 9, y0: 78 + (k % 2) * 2, y1: 81 + (k % 2) * 2, round: 1 });
      paths.push({ x0: 184 + k * 9, x1: 188 + k * 9, y0: 88 - (k % 2) * 2, y1: 91 - (k % 2) * 2, round: 1 });
    }
    const mask = PG.paintTerrain(g, W, H, { dirt: paths, grass: LUSH, grassLip: '#447f2b', pathStyle: 'cobble' });

    const blocked = [
      { x0: POND.x - POND.rx - 6, x1: POND.x + POND.rx + 6, y0: POND.y - POND.ry - 10, y1: POND.y + POND.ry + 6 },
      { x0: GAZEBO.x - 27, x1: GAZEBO.x + 27, y0: 20, y1: GAZEBO.y + 8 },
      { x0: HOUSE.x - 4, x1: HOUSE.x + HOUSE.w + 4, y0: 40, y1: HOUSE.y + 4 },
      { x0: G.PATH_X - 50, x1: G.PATH_X + 50, y0: fountainY - 24, y1: fountainY + 14 },
    ];
    for (let r = 0; r < rows; r++) {
      blocked.push({ x0: G.LEFT - 2, x1: G.LEFT + G.BED_W + 3, y0: G.rowTop(r) - 1, y1: G.bedTop(r) + G.BED_D + G.BED_F + 3 });
      blocked.push({ x0: G.RIGHT - 2, x1: G.RIGHT + G.BED_W + 3, y0: G.rowTop(r) - 1, y1: G.bedTop(r) + G.BED_D + G.BED_F + 3 });
      blocked.push({ x0: G.PATH_X - 14, x1: G.PATH_X + 14, y0: G.bedTop(r) - 4, y1: G.bedTop(r) + 14 });
    }
    PG.paintDecor(g, W, H, mask, rnd, blocked, 1.6);

    // trees: green and cherry blossom, all around the edges
    const trees = [];
    for (let x = -6; x <= W + 6; x += 20 + Math.floor(rnd() * 8)) {
      if (Math.abs(x - GAZEBO.x) < 30) continue;
      trees.push({ x, y: 4 + Math.floor(rnd() * 8), r: 12 + Math.floor(rnd() * 5) });
    }
    for (let y = 40; y < H - 14; y += 21 + Math.floor(rnd() * 7)) {
      trees.push({ x: 3 + Math.floor(rnd() * 5), y, r: 11 + Math.floor(rnd() * 4) });
      trees.push({ x: W - 3 - Math.floor(rnd() * 5), y: y + 10, r: 11 + Math.floor(rnd() * 4) });
    }
    for (let x = -4; x <= W + 6; x += 20 + Math.floor(rnd() * 8)) {
      if (Math.abs(x - G.PATH_X) < 34) continue;
      trees.push({ x, y: H - 2 + Math.floor(rnd() * 5), r: 12 + Math.floor(rnd() * 5) });
    }
    trees.forEach((t, k) => { t.cherry = PG.hash(k, 77) < 0.42; });
    // fallen blossoms under the cherry trees
    for (const t of trees) {
      if (!t.cherry) continue;
      for (let k = 0; k < 26; k++) {
        const x = Math.round(t.x + (rnd() - 0.5) * t.r * 2.6), y = Math.round(t.y + t.r * 0.6 + (rnd() - 0.2) * t.r);
        if (x < 0 || y < 0 || x >= W || y >= H || mask[y * W + x] !== 0) continue;
        px(g, x, y, rnd() < 0.5 ? '#f7b6c8' : '#ffd6e4');
      }
    }

    const fixtures = {};
    drawPond(g, rnd);
    Object.assign(fixtures, drawGazebo(g));
    Object.assign(fixtures, drawGreenhouse(g));
    fixtures.fountain = drawFountain(g, G.PATH_X, fountainY);
    drawBench(g, G.PATH_X - 46, fountainY - 4);
    drawBench(g, G.PATH_X + 32, fountainY - 4);

    // flower beds, minis and tufts
    fixtures.lanterns = [];
    for (let r = 0; r < rows; r++) {
      const bt = G.bedTop(r);
      for (const bx of [G.LEFT, G.RIGHT]) drawStoneBed(g, bx, bt, G.BED_W, rnd);
      const lx = r % 2 ? G.PATH_X + 11 : G.PATH_X - 13;
      drawLantern(g, lx, bt + 2);
      fixtures.lanterns.push({ x: lx + 1, y: bt + 1 });
    }
    for (let i = 0; i < rows * G.perRow; i++) {
      const s = G.slot(i), e = entries[i];
      const bx = s.side ? G.RIGHT : G.LEFT, bt = G.bedTop(s.row);
      const mx = [bx + 5 + s.j * 22, bx + 16 + s.j * 22];
      if (!e) {
        // an empty spot keeps a few green tufts, waiting for its next harvest
        for (const x of mx) PG.drawMiniImg(g, 'tuft2', PG.TUFT[2], x + 1, bt + 15);
        continue;
      }
      const mini = PG.MINI[PG.SPECIES[e.species % PG.SPECIES.length].id];
      g.fillStyle = 'rgba(20,8,0,0.35)'; g.fillRect(s.x + 3, s.base - 1, 11, 2);
      for (const x of mx) PG.drawMiniImg(g, mini.join('/'), mini, x, bt + 15);
    }

    const sorted = trees.slice().sort((a, b) => a.y - b.y);
    for (const t of sorted) PG.drawTree(g, t.x, t.y, t.r, rnd, 'shadow');
    for (const t of sorted) PG.drawTree(g, t.x, t.y, t.r, rnd, 'body', t.cherry ? CHERRY : undefined);

    // warm late-afternoon light over everything
    g.fillStyle = 'rgba(255,205,130,0.07)'; g.fillRect(0, 0, W, H);
    return { canvas: c, fixtures, trees };
  }

  function buildRays(W, H) {
    const c = document.createElement('canvas');
    c.width = W + 80; c.height = H;
    const g = c.getContext('2d');
    const bands = [{ x: 10, w: 22 }, { x: 70, w: 12 }, { x: 140, w: 30 }, { x: 230, w: 16 }, { x: 290, w: 10 }];
    for (const b of bands) {
      for (let y = 0; y < H; y++) {
        const x0 = Math.round(b.x - y * 0.45 + 60);
        const fade = Math.max(0, 1 - y / (H * 0.9));
        g.fillStyle = 'rgba(255,240,190,' + (0.09 * fade).toFixed(3) + ')';
        g.fillRect(x0, y, b.w, 1);
        g.fillStyle = 'rgba(255,240,190,' + (0.05 * fade).toFixed(3) + ')';
        if (y % 2 === 0) { g.fillRect(x0 - 2, y, 2, 1); g.fillRect(x0 + b.w, y, 2, 1); }
      }
    }
    return c;
  }

  // ---------- live view ----------
  PG.Grove = function (canvas, opts) {
    const ctx = canvas.getContext('2d');
    let entries = [], world = null, rays = null, hover = -1;
    const onHover = opts && opts.onHover;

    function rebuild() {
      const rows = G.rows(entries.length);
      const W = G.W, H = G.height(rows);
      canvas.width = W; canvas.height = H;
      world = Object.assign({ rows, W, H }, buildStatic(W, H, rows, entries));
      rays = buildRays(W, H);
      fit();
      if (opts && opts.onLayout) opts.onLayout(world);
    }

    function fit() {
      const avail = canvas.parentElement.clientWidth - 12;
      let s = avail / canvas.width;
      if (s >= 2) s = Math.min(3, Math.floor(s)); // 3x keeps whole rows on screen and leaves room for month tags
      canvas.style.width = Math.floor(canvas.width * s) + 'px';
      canvas.style.height = Math.floor(canvas.height * s) + 'px';
      world && (world.scale = s);
    }
    window.addEventListener('resize', () => { if (world) { fit(); if (opts && opts.onLayout) opts.onLayout(world); } });

    function frame(ms) {
      const t = ms / 1000, hour = new Date().getHours();
      const night = hour >= 20 || hour < 6;
      const W = world.W, H = world.H, f = world.fixtures;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(world.canvas, 0, 0);

      // pond life: koi and glints
      for (let k = 0; k < 4; k++) {
        const a = t * (0.35 + k * 0.07) * (k % 2 ? 1 : -1) + k * 1.7;
        const x = Math.round(POND.x + Math.cos(a) * POND.rx * (0.35 + 0.12 * k));
        const y = Math.round(POND.y + 1 + Math.sin(a) * POND.ry * (0.25 + 0.08 * k));
        const dir = Math.sin(a) * (k % 2 ? 1 : -1) > 0 ? -1 : 1;
        ctx.fillStyle = k === 2 ? '#f4f4f0' : '#f07c2a'; ctx.fillRect(x - 1, y, 3, 1);
        ctx.fillStyle = k === 2 ? '#f07c2a' : '#f4f4f0'; ctx.fillRect(x, y, 1, 1);
        ctx.fillStyle = '#c25a14'; ctx.fillRect(x + 2 * dir, y, 1, 1);
      }
      for (let k = 0; k < 6; k++) {
        if (Math.floor(t * 2 + k * 1.3) % 3 === 0) continue;
        const x = POND.x - 26 + ((k * 17) % 52), y = POND.y - 6 + ((k * 7) % 11);
        ctx.fillStyle = '#d8f1ff'; ctx.fillRect(x, y, 2, 1);
      }
      // fountain spray
      const fo = f.fountain;
      for (let k = 0; k < 22; k++) {
        const p = (t * 0.9 + k / 22) % 1;
        const side = k % 2 ? 1 : -1, spread = 3 + (k % 5);
        const x = Math.round(fo.x + side * spread * p * 1.6);
        const y = Math.round(fo.top - 6 * Math.sin(p * Math.PI) * (1 - p * 0.2) + p * (fo.bowl - fo.top + 2));
        ctx.fillStyle = k % 3 ? '#cfeeff' : '#ffffff';
        ctx.fillRect(x, y, 1, 1);
      }
      for (let k = 0; k < 10; k++) {
        const p = (t * 0.6 + k / 10) % 1;
        const side = k % 2 ? 1 : -1;
        ctx.fillStyle = '#bfe6ff';
        ctx.fillRect(Math.round(fo.x + side * (6 + p * 7)), Math.round(fo.bowl + p * p * 10), 1, 1);
      }
      const rip = (t * 0.8) % 1;
      ctx.fillStyle = 'rgba(220,245,255,' + (0.6 * (1 - rip)).toFixed(2) + ')';
      PG.blockEllipse(ctx, fo.x, fo.base + 1, 6 + rip * 8, 1.5 + rip * 2);
      ctx.fillStyle = '#4aa3e8'; PG.blockEllipse(ctx, fo.x, fo.base + 1, 5 + rip * 8, 1 + rip * 2);

      // the harvested plants
      for (let i = 0; i < entries.length; i++) {
        const s = G.slot(i), e = entries[i];
        const sway = Math.floor(t * 0.9 + i * 0.37) % 2;
        PG.drawPlant(ctx, e.species % PG.SPECIES.length, 4, s.x, s.base, sway, i === hover ? 'gold' : 'dark');
      }
      // twinkles
      for (let k = 0; k < Math.min(8, entries.length); k++) {
        const i = Math.floor(PG.hash(k, Math.floor(t * 0.7)) * entries.length);
        const s = G.slot(i), ph = (t * 0.7 * 3 + k) % 3;
        if (ph > 1) continue;
        const x = s.x + 3 + Math.floor(PG.hash(k, 3) * 10), y = s.base - 18 + Math.floor(PG.hash(k, 4) * 8);
        ctx.fillStyle = '#fff7b0'; ctx.fillRect(x, y, 1, 1);
        if (ph < 0.5) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
      }

      if (!night) {
        // bees over the flowers
        for (let k = 0; k < Math.min(5, entries.length); k++) {
          const s = G.slot(Math.floor(PG.hash(k, 9) * entries.length));
          const x = Math.round(s.x + 8 + Math.sin(t * 3.1 + k) * 9), y = Math.round(s.base - 20 + Math.cos(t * 2.3 + k * 2) * 4);
          ctx.fillStyle = '#f7d046'; ctx.fillRect(x, y, 2, 1);
          ctx.fillStyle = '#1b1b2a'; ctx.fillRect(x + 1, y, 1, 1);
          if (Math.floor(t * 12 + k) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y - 1, 1, 1); }
        }
        // butterflies
        const cols = ['#f4f4f0', '#f7d046', '#f29bc0', '#a8d8ff', '#f07c2a'];
        for (let k = 0; k < 5; k++) {
          const x = Math.round(((k * 61 + t * (5 + k * 2)) % (W - 40)) + 20);
          const y = Math.round((PG.hash(k, 21) * (H - 60)) + 30 + Math.sin(t * 2 + k) * 6);
          const open = Math.floor(t * 8 + k) % 2 === 0;
          ctx.fillStyle = '#1b1b2a'; ctx.fillRect(x, y, 1, 1);
          ctx.fillStyle = cols[k];
          if (open) { ctx.fillRect(x - 1, y - 1, 1, 2); ctx.fillRect(x + 1, y - 1, 1, 2); } else ctx.fillRect(x, y - 1, 1, 1);
        }
        // light rays drifting slowly
        ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 0.4);
        ctx.drawImage(rays, Math.round(-60 + Math.sin(t * 0.08) * 8), 0);
        ctx.globalAlpha = 1;
      }

      // falling cherry petals
      for (let k = 0; k < 26; k++) {
        const x = Math.round((PG.hash(k, 31) * W + t * (6 + (k % 4) * 2) + Math.sin(t * 1.3 + k) * 5) % (W + 10)) - 5;
        const y = Math.round((PG.hash(k, 32) * H + t * (9 + (k % 5) * 2)) % (H + 10)) - 5;
        ctx.fillStyle = k % 3 ? '#f7b6c8' : '#ffd6e4';
        ctx.fillRect(x, y, Math.floor(t * 2 + k) % 3 ? 2 : 1, 1);
      }

      if (night) {
        ctx.fillStyle = 'rgba(12,18,56,0.48)'; ctx.fillRect(0, 0, W, H);
        for (const l of f.lanterns) {
          const flick = 0.22 + 0.06 * Math.sin(t * 7 + l.y);
          ctx.fillStyle = 'rgba(255,215,110,' + flick.toFixed(3) + ')'; PG.blockEllipse(ctx, l.x, l.y + 1, 8, 5);
          ctx.fillStyle = '#ffd35a'; ctx.fillRect(l.x - 1, l.y, 3, 3);
        }
        ctx.fillStyle = 'rgba(255,220,140,0.28)'; ctx.fillRect(f.glass.x, f.glass.y, f.glass.w, f.glass.h);
        for (const [k, l] of f.lights.entries()) {
          ctx.fillStyle = Math.floor(t * 2 + k) % 3 ? '#ffe680' : '#fff6c8';
          ctx.fillRect(l.x, l.y, 1, 1);
        }
        for (let k = 0; k < 26; k++) {
          if (Math.sin(t * 2 + k * 3) < 0.1) continue;
          const x = Math.round(PG.hash(k, 1) * W + Math.sin(t * 0.5 + k) * 8);
          const y = Math.round(PG.hash(k, 2) * H + Math.cos(t * 0.4 + k * 2) * 6);
          ctx.fillStyle = 'rgba(247,247,138,0.3)'; ctx.fillRect(x - 1, y - 1, 3, 3);
          ctx.fillStyle = '#f7f78a'; ctx.fillRect(x, y, 1, 1);
        }
      } else if (hour >= 17) {
        ctx.fillStyle = 'rgba(255,120,60,0.12)'; ctx.fillRect(0, 0, W, H);
      }
      requestAnimationFrame(frame);
    }

    function pick(ev) {
      const r = canvas.getBoundingClientRect();
      const x = (ev.clientX - r.left - canvas.clientLeft) * canvas.width / canvas.clientWidth;
      const y = (ev.clientY - r.top - canvas.clientTop) * canvas.height / canvas.clientHeight;
      for (let i = 0; i < entries.length; i++) {
        const s = G.slot(i);
        if (x >= s.x - 2 && x < s.x + 18 && y >= s.base - 25 && y < s.base + 6) return i;
      }
      return -1;
    }
    canvas.addEventListener('mousemove', ev => {
      hover = pick(ev);
      canvas.style.cursor = hover >= 0 ? 'pointer' : 'default';
      if (onHover) onHover(hover >= 0 ? entries[hover] : null, ev);
    });
    canvas.addEventListener('mouseleave', () => { hover = -1; if (onHover) onHover(null); });
    canvas.addEventListener('click', ev => {
      hover = pick(ev);
      if (onHover) onHover(hover >= 0 ? entries[hover] : null, ev);
    });

    let started = false;
    return {
      setEntries(list) {
        entries = list;
        rebuild();
        if (!started) { started = true; requestAnimationFrame(frame); }
      },
      world: () => world,
    };
  };
})();
