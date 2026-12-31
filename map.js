/* The live map behind the page. Every frame: move the camera, search routes from the cursor, light up what is within 30 minutes, move the trains. */
const LiveMap = (() => {
  const cv = document.getElementById('map'), g = cv.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, HALF = 1800, LIMIT = 2700, FIRST = 450 * 60, LAST = 494 * 60, SPEED = 40; // 40 seconds of timetable per second
  const LOW = [36, 96, 178], HIGH = [255, 255, 255], BUCKETS = 14, COLORS = Array.from({ length: BUCKETS + 1 }, (_, i) => { const q = (i / BUCKETS) ** 0.85; return `rgb(${LOW.map((v, k) => Math.round(v + (HIGH[k] - v) * q)).join()})`; });
  let city = null, W = 0, H = 0, clock = 480 * 60, paused = calm, last = 0, light, base, segs = [], trains = [], searched = null, route = null, routeAge = 0, shown = '', onInfo = () => {}, wander = null, wanderAt = 0, touched = -1e9, hover = null, scene = 'start', sceneAge = 0, legs = [], lens = 0;
  const cam = { x: -900, y: 300, s: 0.04, fx: 0.62, fy: 0.5 }, want = { ...cam }, mouse = { x: 0, y: 0, sx: 0, sy: 0, on: false }, you = { x: 0, y: 0 };
  const X = (x) => W * cam.fx + (x - cam.x) * cam.s, Y = (y) => H * cam.fy - (y - cam.y) * cam.s;
  const ease = (dt, rate) => (calm ? 1 : 1 - Math.exp(-dt * rate));

  function size() {
    const q = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * q); cv.height = Math.round(H * q); g.setTransform(q, 0, 0, q, 0, 0); aim(scene, true);
  }
  /** Camera for each part of the page. On phones the map is free at the top, on wide screens to the right of the text. */
  function aim(id, jump) {
    const wide = W >= 900, p = PROJECTS.find((q) => q.id === id), min = Math.min(W * (wide ? 0.55 : 1), H * (wide ? 1 : 0.6));
    const span = { about: 15500, start: wide ? 19000 : 15500, site: 3600, connections: 5200, u5: wide ? 7400 : 7000, treffly: 15000, studies: 9000 }[id] || 15000, at = { start: wide ? [-1800, 200] : [-2300, 700], u5: [-5500, 300], treffly: [-1200, 1300], about: [-900, 300], studies: [600, 990] }[id] || p?.at || [0, 0];
    Object.assign(want, { x: at[0], y: at[1], s: min / span, fx: wide ? (id === 'start' ? 0.66 : 0.76) : 0.5, fy: wide ? 0.5 : id === 'start' ? (H < 700 ? 0.54 : 0.53) : 0.27 }); if (jump) Object.assign(cam, want);
    if (scene !== id) { scene = id; sceneAge = 0; legs = []; wander = calm ? null : wander; wanderAt = calm ? 0 : performance.now() - 5200; }
  }
  function prepare(buffer) {
    city = new City(buffer); light = new Float32Array(city.nZones); base = Float32Array.from(city.pop, (p) => 0.42 + 0.58 * Math.min(1, Math.sqrt(p / 420)));
    const at = (x, y) => { let b = -1, m = 400; City.within(city.stopGrid, city.stop, x, y, 400, (q, d) => { if (d < m) { m = d; b = q; } }); return b; };
    for (const kind of ['T', 'S', 'U']) for (const [x1, y1, x2, y2] of city.lines[kind] || []) segs.push({ kind, x1, y1, x2, y2, a: at(x1, y1), b: at(x2, y2), v: 0 });
    for (let t = 0; t < city.nTrips; t++) { const k = city.routes[city.tripRoute[t]][1]; if (k !== 'B') trains.push({ kind: k, i: city.tripAt[t], n: city.tripAt[t + 1] }); }
    city.big = new Set(); for (let t = 0; t < city.nTrips; t++) if ('US'.includes(city.routes[city.tripRoute[t]][1])) for (let i = city.tripAt[t]; i < city.tripAt[t + 1]; i++) { city.big.add(city.run.a[i]); city.big.add(city.run.b[i]); }
    city.bigList = [...city.big].filter((q) => Math.hypot(city.stop[2 * q] + 900, city.stop[2 * q + 1]) < 8500);
  }
  function nameNear(x, y) { let b = -1, m = Infinity; City.within(city.stopGrid, city.stop, x, y, 800, (q, d) => { const w = d * (city.big.has(q) ? 0.45 : 1); if (w < m) { m = w; b = q; } }); return b < 0 ? '' : city.names[b]; }
  function near(x, y) { // outside walking distance of any stop: go on from the closest one
    const p = city.stop; let b = -1, m = Infinity; for (let i = 0; i < city.nStops; i++) { const d = (p[2 * i] - x) ** 2 + (p[2 * i + 1] - y) ** 2; if (d < m) { m = d; b = i; } } return m <= 640000 ? [x, y] : [p[2 * b], p[2 * b + 1]];
  }
  const target = () => { // the project the yellow route leads to: the one pointed at, the one being read, or the nearest
    const live = PROJECTS.filter((p) => p.live); if (hover) return live.find((p) => p.id === hover); const now = live.find((p) => p.id === scene); if (now) return now; if (scene === 'studies') return { id: 'tum', at: [891, 990] };
    return live.reduce((a, b) => (Math.hypot(a.at[0] - you.x, a.at[1] - you.y) < Math.hypot(b.at[0] - you.x, b.at[1] - you.y) ? a : b));
  };
  function search(now) {
    const goal = target(), minute = Math.floor(clock / 60);
    if (searched && searched.goal === goal.id && searched.minute === minute && Math.hypot(searched.x - you.x, searched.y - you.y) < Math.max(40, 2 / cam.s)) return;
    if (!searched || searched.goal !== goal.id) routeAge = 0;
    searched = { x: you.x, y: you.y, minute, goal: goal.id }; city.search(you.x, you.y, minute * 60, LIMIT);
    const people = city.people(HALF); segs.forEach((e) => { const r = Math.max(e.a < 0 ? Infinity : city.reach[e.a], e.b < 0 ? Infinity : city.reach[e.b]) - minute * 60; e.t = r <= HALF ? 1 - 0.5 * (r / HALF) : r <= LIMIT ? 0.12 : 0; });
    route = city.trip_to(goal.at[0], goal.at[1], you.x, you.y);
    if (scene === 'treffly' && !legs.length) { legs = [['A', 1966 - 500, 3950], ['B', -7270, 1001], ['C', 2600, -3250]].map(([n, x, y]) => { city.search(x, y, 480 * 60, LIMIT); return { n, x, y, r: city.trip_to(goal.at[0], goal.at[1], x, y) }; }); city.search(you.x, you.y, minute * 60, LIMIT); }
    onInfo({ clock: minute, name: nameNear(you.x, you.y), people, goal: goal.id, minutes: route && route.seconds <= 3600 ? Math.max(1, Math.round(route.seconds / 60)) : null, rides: route ? route.rides.map((r) => r[0]).filter((r, i, l) => r !== l[i - 1]) : [] });
  }
  const line = (pts, n = pts.length) => { g.beginPath(); for (let i = 0; i < n; i++) i ? g.lineTo(X(pts[i][0]), Y(pts[i][1])) : g.moveTo(X(pts[i][0]), Y(pts[i][1])); };
  function along(pts, q) { // the first part of a path, as a new path
    const d = pts.map((p, i) => (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0)); let left = d.reduce((a, b) => a + b, 0) * Math.min(1, q); const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) { if (d[i] >= left) { const f = d[i] ? left / d[i] : 0; out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]); break; } left -= d[i]; out.push(pts[i]); } return out;
  }
  const disc = (x, y, r, fill, edge) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (edge) { g.lineWidth = 3; g.strokeStyle = edge; g.stroke(); } };
  const word = (s, x, y, px = 15, color = '#fff', align = 'center') => { g.font = `700 ${px}px Overpass, Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; if (color === '#fff') { g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#0b3f8c'; g.strokeText(s, x, y + px * 0.08); } g.fillStyle = color; g.fillText(s, x, y + px * 0.08); };
  function overlay() { // what each project adds to the map
    const a = calm ? 1 : Math.min(1, sceneAge / 0.9), p = PROJECTS.find((q) => q.id === scene); g.globalAlpha = a;
    if (scene === 'site') {
      const [x, y] = [X(p.at[0]), Y(p.at[1])];
      for (const m of [5, 10, 15]) { const r = (m / City.WALK) * 60 * cam.s * (0.6 + 0.4 * a); g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 2; g.strokeStyle = '#ffffffb0'; g.stroke(); g.fillStyle = '#0b3f8c'; g.fillRect(x - 32, y - r - 11, 64, 22); word(`${m} min`, x, y - r); }
      g.fillStyle = '#ffd21f'; g.fillRect(x - 13, y - 13, 26, 26); g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeRect(x - 13, y - 13, 26, 26);
    } else if (scene === 'connections') { // of 100 changes: 72 worked, 20 were missed, 8 failed because of a cancelled train
      const [x, y] = [X(p.at[0]), Y(p.at[1])], n = Math.floor(100 * Math.min(1, sceneAge / 1.4 + (calm ? 1 : 0)));
      disc(x, y, 118, '#0b3f8ce8'); for (let i = 0; i < n; i++) { const r = 34 + 24 * (i % 4), q = ((i - (i % 4)) / 100) * Math.PI * 2 - Math.PI / 2 + (i % 4) * 0.06; disc(x + r * Math.cos(q), y + r * Math.sin(q), i < 72 ? 5.5 : 5.5, i < 72 ? '#fff' : i < 92 ? '#ffd21f' : '#5c8fd6'); }
      word(document.documentElement.lang === 'de' ? '72 %' : '72%', x, y - 1, 18);
    } else if (scene === 'u5') {
      const pts = [[-4320, 0], [-5470, -489], [-6572, 512], [-7270, 1001]]; pts[0] = u5start(); line(along(pts, sceneAge / 1.6 + (calm ? 1 : 0))); g.lineWidth = 9; g.strokeStyle = '#ffd21f'; g.stroke();
      pts.forEach((q, i) => { if (calm || sceneAge > i * 0.45) disc(X(q[0]), Y(q[1]), 8, '#fff', '#0b3f8c'); }); [['Laimer Platz', 18, -20, 'left'], ['Baumschule Laim', 0, 26], ['Am Knie', 16, -14, 'left'], ['Pasing', 0, -24]].forEach(([s, dx, dy, side], i) => { if (calm || sceneAge > i * 0.45) word(s, X(pts[i][0]) + dx, Y(pts[i][1]) + dy, 15, '#fff', side); });
    } else if (scene === 'treffly') {
      for (const l of legs) { if (!l.r) continue; const pts = along(l.r.path, sceneAge / 1.8 + (calm ? 1 : 0)); line(pts); g.lineWidth = 6; g.strokeStyle = '#ffd21f'; g.stroke(); }
      for (const l of legs) { disc(X(l.x), Y(l.y), 15, '#fff'); word(l.n, X(l.x), Y(l.y), 16, '#0b3f8c'); if (l.r) word(`${Math.round(l.r.seconds / 60)} min`, X(l.x) - (l.n === 'A' ? 50 : 0), Y(l.y) + (l.n === 'A' ? 0 : 28), 15); }
      disc(X(p.at[0]), Y(p.at[1]), 11, '#ffd21f', '#fff');
    } else if (scene === 'studies') { disc(X(891), Y(990), 10, '#ffd21f', '#fff'); word('TU München', X(891), Y(990) - 26, 17); }
    g.globalAlpha = 1;
  }
  let laim = null; const u5start = () => (laim ||= (() => { const q = city.names.findIndex((n, i) => n === 'Laimer Platz' && city.big.has(i)); return q < 0 ? [-4300, 130] : [city.stop[2 * q], city.stop[2 * q + 1]]; })());

  function frame(ms) {
    requestAnimationFrame(frame); if (document.hidden) { last = ms; return; }
    const dt = Math.min(0.05, (ms - last) / 1000); last = ms; if (!dt) return; sceneAge += dt; routeAge += dt;
    const k = ease(dt, 3.2); for (const q of ['x', 'y', 's', 'fx', 'fy']) cam[q] += (want[q] - cam[q]) * k;
    g.fillStyle = '#0b3f8c'; g.fillRect(0, 0, W, H); if (!city) return;
    if (!paused) { clock += dt * SPEED; if (clock > LAST) clock = FIRST; }
    // where are you: the cursor, or a stroll from station to station until someone moves
    let px, py; if (mouse.on && ms - touched < 9000 + (mouse.pen ? 0 : 1e12)) { [px, py] = near(cam.x + (mouse.x - W * cam.fx) / cam.s, cam.y - (mouse.y - H * cam.fy) / cam.s); }
    else { if (!wander || (!paused && ms - wanderAt > (scene === 'start' ? 3800 : 6500))) { const free = city.bigList.filter((s) => { const x = X(city.stop[2 * s]), y = Y(city.stop[2 * s + 1]); return x > (W >= 900 ? W * 0.54 : 20) && x < W - 30 && y > (scene === 'start' && W < 900 ? H * 0.34 : 80) && y < (W >= 900 ? H - 60 : scene === 'start' ? H * 0.7 : H * 0.48); }), q = (calm || !wander) && scene === 'start' ? -1 : free.length ? free[Math.floor(Math.random() * free.length)] : -1; wander = q < 0 ? [1115, -290] : [city.stop[2 * q], city.stop[2 * q + 1]]; wanderAt = ms; } [px, py] = wander; }
    const f = ease(dt, mouse.on ? 16 : 1.6); you.x += (px - you.x) * f; you.y += (py - you.y) * f; search(ms);
    // people: one dot for each 200 m square
    const { zone, time, nZones } = city, unit = 200 * cam.s, ux = X(you.x), uy = Y(you.y), lists = COLORS.map(() => []), wx = W + 20, hy = H + 20, slow = calm ? 1 : dt;
    for (let i = 0; i < nZones; i++) {
      const t = time[i], to = t <= HALF ? 1 - 0.62 * (t / HALF) : t <= LIMIT ? 0.17 * (1 - (t - HALF) / (LIMIT - HALF)) : 0, v = (light[i] += (to - light[i]) * (calm ? 1 : Math.min(1, slow * (to > light[i] ? 14 - Math.min(11, t / 190) : 4)))); // near places light up first, so the light spreads
      const x = X(zone[2 * i]); if (x < -20 || x > wx) continue; const y = Y(zone[2 * i + 1]); if (y < -20 || y > hy) continue; lists[Math.round(v * BUCKETS)].push(x, y, base[i], v);
    }
    for (let b = 0; b <= BUCKETS; b++) { g.fillStyle = COLORS[b]; const l = lists[b]; for (let i = 0; i < l.length; i += 4) { const d = Math.hypot(l[i] - ux, l[i + 1] - uy), z = Math.min(46, Math.max(1.3, unit * 0.62 * l[i + 2] * (0.72 + 0.5 * l[i + 3]) * (1 + 0.5 * Math.exp(-(d * d) / 9000)))); g.fillRect(l[i] - z / 2, l[i + 1] - z / 2, z, z); } }
    // network
    g.lineCap = g.lineJoin = 'round'; for (const e of segs) { e.v += ((e.t || 0) - e.v) * ease(dt, 6); g.beginPath(); g.moveTo(X(e.x1), Y(e.y1)); g.lineTo(X(e.x2), Y(e.y2)); g.lineWidth = (e.kind === 'T' ? 1 : 2.2) + e.v * (e.kind === 'T' ? 0.6 : 1.6); g.strokeStyle = `rgba(${e.v > 0.02 ? '255,255,255' : '150,190,240'},${(e.kind === 'T' ? 0.2 : 0.42) + 0.5 * e.v})`; g.stroke(); }
    const run = city.run; for (const q of trains) { // trains between two stops, or waiting at one
      if (clock < run.dep[q.i] || clock > run.arr[q.n - 1]) continue; let i = q.i; while (i < q.n - 1 && run.dep[i + 1] <= clock) i++;
      const w = Math.min(1, Math.max(0, (clock - run.dep[i]) / Math.max(1, run.arr[i] - run.dep[i]))), a = run.a[i], b = run.b[i], s = city.stop, x = X(s[2 * a] + (s[2 * b] - s[2 * a]) * w), y = Y(s[2 * a + 1] + (s[2 * b + 1] - s[2 * a + 1]) * w); if (x < 0 || y < 0 || x > W || y > H) continue;
      disc(x, y, (q.kind === 'T' ? 2 : 3.6) * Math.min(1.8, Math.max(1, cam.s / 0.05)), '#fff', null); if (q.kind !== 'T') disc(x, y, 1.6, '#0b3f8c');
    }
    if (route && scene !== 'treffly') { const tone = scene === 'u5' ? '#fff' : '#ffd21f'; const pts = along(route.path, calm ? 1 : routeAge / 0.7); line(pts); g.lineWidth = 9; g.strokeStyle = '#0b3f8c'; g.stroke(); line(pts); g.lineWidth = 5; g.strokeStyle = tone; g.stroke(); }
    overlay();
    disc(ux, uy, 9, '#ffd21f', '#0b3f8c'); if (!calm && !paused) { const q = (ms / 1600) % 1; g.beginPath(); g.arc(ux, uy, 9 + 34 * q, 0, 7); g.lineWidth = 2; g.strokeStyle = `rgba(255,210,31,${0.8 * (1 - q)})`; g.stroke(); }
    LiveMap.moved?.(X, Y);
  }
  const point = (e) => { if (e.target.closest?.('.panel, .top, .rail')) { mouse.on = false; return; } // reading: the map goes on by itself
     mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; mouse.pen = e.pointerType !== 'mouse'; touched = performance.now(); };
  addEventListener('pointermove', point, { passive: true }); addEventListener('pointerdown', point, { passive: true }); addEventListener('resize', size); size(); requestAnimationFrame((t) => { last = t; frame(t); });
  return {
    async load(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); prepare(b); }, // the file is packed with gzip
    info(f) { onInfo = f; }, scene: (id) => { if (id !== scene) aim(id); }, point: (id) => { hover = id; }, pause: (v) => { paused = v; }, get paused() { return paused; }, refresh() { searched = null; }, state: () => ({ scene, clock, you: { ...you }, lit: light ? light.reduce((a, v) => a + (v > 0.3), 0) : 0, ready: !!city }),
  };
})();
