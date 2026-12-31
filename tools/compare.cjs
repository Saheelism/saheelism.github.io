// Compares the browser route search with the Python model of munich-transit-scenarios: node tools/compare.cjs reference.json
const fs = require('fs'), zlib = require('zlib'), { City } = require('../engine.js');
const raw = zlib.gunzipSync(fs.readFileSync(__dirname + '/../city.bin')); let t0 = performance.now();
const c = new City(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); console.log('ready in', Math.round(performance.now() - t0), 'ms;', c.m, 'connections');
const R = JSON.parse(fs.readFileSync(process.argv[2])); let n = 0, bad = 0, worst = 0; t0 = 0;
R.starts.forEach((s, i) => R.o.forEach(([x, y], j) => { const a = performance.now(), t = c.search(x, y, s * 60, 45 * 60); t0 += performance.now() - a;
  R.t[i][j].forEach((v, k) => { const w = Math.min(45, t[k] / 60), d = Math.abs(v - w); n++; if (d > 0.35) bad++; if (d > worst) worst = d; }); }));
console.log(n, 'travel times compared, more than 20 s apart:', bad, `(${(100 * bad / n).toFixed(3)} %)`, 'largest gap', worst.toFixed(2), 'min; one search', (t0 / 160).toFixed(1), 'ms');
let trips = 0, broken = 0; for (const [x, y] of R.o) { c.search(x, y, 480 * 60, 45 * 60); for (const [u, v] of [[-4100, -740], [0, 0], [2000, 2400]]) { const r = c.trip_to(u, v, x, y); if (r) { trips++; if (!(r.seconds > 0) || r.path.length < 2 || r.path[0][0] !== x) broken++; if (trips < 8) console.log(Math.round(r.seconds / 60), 'min', r.rides.map((q) => q[0]).join(' > '), r.path.length); } } }
console.log(trips, 'trips drawn, broken:', broken); if (bad / n > 0.002 || broken) process.exit(1);
