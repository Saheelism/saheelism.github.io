/* Route search for the live map: the same method as github.com/Saheelism/munich-transit-scenarios (connection scan), for one start and one departure time.
   Walking 4.8 km/h with 30 % detour, up to 800 m to and from stops and 500 m between them, 2 minutes to change. Times in seconds, places in metres. */
class City {
  static WALK = (60 * 1.3) / 80; // seconds per metre in a straight line
  constructor(buffer) {
    const n = new DataView(buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
    let at = 4 + n; const take = (T, k) => { const a = new T(buffer.slice(at, at + k * T.BYTES_PER_ELEMENT)); at += k * T.BYTES_PER_ELEMENT; return a; };
    Object.assign(this, { names: h.names, routes: h.routes, lines: h.lines, outline: h.city, nStops: h.stops, nZones: h.zones, nTrips: h.trips });
    this.stop = take(Int32Array, h.stops * 2); this.zone = take(Int32Array, h.zones * 2); const first = take(Int32Array, h.trips);
    this.pop = take(Uint16Array, h.zones); const len = take(Uint16Array, h.patterns), route = take(Uint16Array, h.patterns), flat = take(Uint16Array, h.flat), pat = take(Uint16Array, h.trips), hop = take(Uint16Array, h.hops);
    const begin = new Uint32Array(h.patterns + 1); for (let i = 0; i < h.patterns; i++) begin[i + 1] = begin[i] + len[i];
    let m = 0; for (let t = 0; t < h.trips; t++) m += len[pat[t]] - 1;
    const dep = new Int32Array(m), arr = new Int32Array(m), a = new Uint16Array(m), b = new Uint16Array(m), trip = new Uint16Array(m);
    this.tripAt = new Uint32Array(h.trips + 1); this.tripRoute = new Uint16Array(h.trips);
    let k = 0, x = 0;
    for (let t = 0; t < h.trips; t++) { // each trip: ride times of all hops, then the waiting times between them
      const p = pat[t], c = len[p] - 1; let now = first[t]; this.tripAt[t] = k; this.tripRoute[t] = route[p];
      for (let i = 0; i < c; i++) { dep[k] = now; now += hop[x + i]; arr[k] = now; if (i < c - 1) now += hop[x + c + i]; a[k] = flat[begin[p] + i]; b[k] = flat[begin[p] + i + 1]; trip[k++] = t; }
      x += 2 * c - 1;
    }
    this.tripAt[h.trips] = k; this.run = { dep, arr, a, b }; // in order of trips, for the moving trains
    const order = Array.from({ length: m }, (_, i) => i).sort((i, j) => dep[i] - dep[j] || i - j), pick = (s) => s.constructor.from(order, (i) => s[i]);
    this.dep = pick(dep); this.arr = pick(arr); this.a = pick(a); this.b = pick(b); this.trip = pick(trip); this.m = m;
    this.links = this.near(this.stop, this.stop, 500, true); this.exits = this.near(this.stop, this.zone, 800);
    const S = h.stops; this.ready = new Float64Array(S); this.reach = new Float64Array(S); this.rode = new Float64Array(S); this.from = new Int32Array(S); this.leg = new Int32Array(S); this.board = new Int32Array(h.trips); this.legIn = new Int32Array(m); this.time = new Float32Array(h.zones);
    this.grid = City.bins(this.zone, 800); this.stopGrid = City.bins(this.stop, 800);
  }
  static bins(p, size) { const g = new Map(); for (let i = 0; i < p.length / 2; i++) { const k = Math.floor(p[2 * i] / size) * 4096 + Math.floor(p[2 * i + 1] / size); g.has(k) ? g.get(k).push(i) : g.set(k, [i]); } return { g, size }; }
  static within({ g, size }, p, x, y, r, f) {
    const cx = Math.floor(x / size), cy = Math.floor(y / size);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const q of g.get(i * 4096 + j) || []) { const d = Math.hypot(p[2 * q] - x, p[2 * q + 1] - y); if (d <= r) f(q, d); }
  }
  near(p, q, r, link) { // for each point of p: points of q within r metres, as pointer, index and seconds
    const g = City.bins(q, r), ptr = new Uint32Array(p.length / 2 + 1), to = [], s = [];
    for (let i = 0; i < p.length / 2; i++) { City.within(g, q, p[2 * i], p[2 * i + 1], r, (j, d) => { if (link && i === j) return; to.push(j); s.push(link ? Math.max(60, d * City.WALK) : d * City.WALK); }); ptr[i + 1] = to.length; }
    return { ptr, to: Uint16Array.from(to), s: Float32Array.from(s) };
  }
  /** Travel times in seconds from (x, y), leaving at `start`, to all zones (this.time) and stops (this.reach). */
  search(x, y, start, limit) {
    const { ready, reach, rode, from, leg, board, legIn, time, dep, arr, a, b, trip, links, exits } = this;
    ready.fill(Infinity); reach.fill(Infinity); rode.fill(Infinity); from.fill(-1); leg.fill(-1); board.fill(-1); time.fill(Infinity);
    this.start = start;
    City.within(this.stopGrid, this.stop, x, y, 800, (q, d) => { reach[q] = ready[q] = start + d * City.WALK; });
    City.within(this.grid, this.zone, x, y, 800, (q, d) => { time[q] = d * City.WALK; });
    let lo = 0, hi = this.m; while (lo < hi) { const c = (lo + hi) >> 1; dep[c] < start ? (lo = c + 1) : (hi = c); }
    for (let k = lo; k < this.m && dep[k] <= start + limit; k++) {
      const t = trip[k]; if (board[t] < 0) { if (ready[a[k]] > dep[k]) continue; board[t] = k; }
      const s = b[k], v = arr[k]; legIn[k] = board[t];
      if (v < rode[s]) {
        rode[s] = v;
        if (v < reach[s]) { reach[s] = v; leg[s] = k; from[s] = s; }
        if (v + 120 < ready[s]) ready[s] = v + 120;
        for (let j = links.ptr[s]; j < links.ptr[s + 1]; j++) { const q = links.to[j], w = links.s[j]; if (v + w < reach[q]) { reach[q] = v + w; leg[q] = k; from[q] = s; } if (v + Math.max(w, 120) < ready[q]) ready[q] = v + Math.max(w, 120); }
      }
    }
    for (let q = 0; q < this.nStops; q++) { const r = reach[q] - start; if (r > limit) continue; for (let i = exits.ptr[q]; i < exits.ptr[q + 1]; i++) { const v = r + exits.s[i], u = exits.to[i]; if (v < time[u]) time[u] = v; } }
    return time;
  }
  people(limit) { let n = 0; for (let i = 0; i < this.nZones; i++) if (this.time[i] <= limit) n += this.pop[i]; return n; }
  /** The last search as a trip to (x, y): seconds, lines used and the stops passed; null if it is out of reach. */
  trip_to(x, y, sx, sy) {
    const d0 = Math.hypot(x - sx, y - sy); let best = d0 <= 800 ? d0 * City.WALK : Infinity, stop = -1;
    City.within(this.stopGrid, this.stop, x, y, 800, (q, d) => { const v = this.reach[q] - this.start + d * City.WALK; if (v < best) { best = v; stop = q; } });
    if (best === Infinity) return null;
    const path = [[x, y]], rides = [], seen = new Set();
    for (let q = stop; q >= 0 && this.leg[q] >= 0 && !seen.has(q);) {
      seen.add(q); const off = this.leg[q], on = this.legIn[off], t = this.trip[off]; path.push([this.stop[2 * q], this.stop[2 * q + 1]]); if (this.from[q] !== q) path.push([this.stop[2 * this.from[q]], this.stop[2 * this.from[q] + 1]]);
      const ride = []; for (let i = this.tripAt[t]; i < this.tripAt[t + 1]; i++) if (this.run.dep[i] >= this.dep[on] && this.run.arr[i] <= this.arr[off]) ride.push(this.run.a[i]);
      for (const s of ride.reverse()) path.push([this.stop[2 * s], this.stop[2 * s + 1]]);
      rides.unshift(this.routes[this.tripRoute[t]]);
      // where did this ride start from? either a stop reached by an earlier ride or a walk from the start
      const at = this.a[on]; let prev = -1, bestT = Infinity;
      const need = this.dep[on], ok = (s, w) => { const v = this.rode[s] + w; if (v <= need && v < bestT) { bestT = v; prev = s; } };
      const walk = Math.hypot(this.stop[2 * at] - sx, this.stop[2 * at + 1] - sy);
      if (walk > 800 || this.start + walk * City.WALK > need) { ok(at, 120); for (let j = this.links.ptr[at]; j < this.links.ptr[at + 1]; j++) ok(this.links.to[j], Math.max(this.links.s[j], 120)); }
      if (prev < 0) break;
      if (prev !== at) path.push([this.stop[2 * prev], this.stop[2 * prev + 1]]);
      // continue with the ride that arrived at prev
      const v = this.rode[prev]; let k = -1; for (let i = this.m - 1; i >= 0; i--) if (this.b[i] === prev && this.arr[i] === v && this.board[this.trip[i]] >= 0 && this.board[this.trip[i]] <= i) { k = i; break; }
      if (k < 0) break; this.leg[prev] = k; this.from[prev] = prev; this.legIn[k] = this.board[this.trip[k]]; q = prev; path.pop();
    }
    path.push([sx, sy]);
    return { seconds: best, rides, path: path.reverse() };
  }
}
if (typeof module !== 'undefined') module.exports = { City };
