"""Packs the morning network of munich-transit-scenarios for the live map. Run inside that repository: python make_map.py <output>"""
import gzip, json, re, struct, sys
from pathlib import Path
import numpy as np, pandas as pd
from mts import access
from mts.network import load, to_xy
FROM, TO = 450, 540          # connections leaving 07:30 to 09:00
net = load(Path('data')); z = access.zones(pd.read_csv('data/population.csv.gz')); web = json.load(open('results/web.json'))
c = net.conn[(net.conn.dep >= FROM) & (net.conn.dep < TO)].copy()
c['kind'] = [m if m in 'UB' else ('S' if re.fullmatch(r'S\d+', r) else 'T' if m == 'T' else 'R') for m, r in zip(c['mode'], c.route)]
O = to_xy([48.14], [11.56])[0]
used = np.unique(np.r_[c.a, c.b]); num = {s: i for i, s in enumerate(used)}
sxy = np.round((to_xy(net.stops.lat, net.stops.lon)[used] - O)).astype(np.int32)
zxy = np.round((to_xy(z.lat, z.lon) - O)).astype(np.int32)
sec = lambda v: int(round(v * 60))
routes, patterns, trips, hops = {}, {}, [], []
for t, g in c.groupby('trip', sort=False):
    g = g.sort_values('dep', kind='stable')
    a, b = g.a.map(num).tolist(), g.b.map(num).tolist()
    assert a[1:] == b[:-1], t                       # one unbroken run
    r = routes.setdefault((g.route.iloc[0], g.kind.iloc[0]), len(routes)); p = patterns.setdefault((r, *a, b[-1]), len(patterns))
    d, e = [sec(v) for v in g.dep], [sec(v) for v in g.arr]
    trips.append((p, d[0])); hops += [(y - x) for x, y in zip(d, e)] + [(x - y) for x, y in zip(d[1:], e[:-1])]
    assert min(hops[-(2 * len(a) - 1):]) >= 0
assert max(hops) < 65536
P = list(patterns); out = bytearray()
flat = [s for p in P for s in p[1:]]
head = dict(stops=len(used), zones=len(z), patterns=len(P), flat=len(flat), trips=len(trips), hops=len(hops),
            routes=[list(k) for k in routes], names=[net.stops.station[s] for s in used], source='MVV timetable for Wednesday 13 January 2027, CC BY 4.0; Zensus 2022, Destatis',
            lines={k: [[int(round(v)) for v in (*(to_xy([s[0]], [s[1]])[0] - O), *(to_xy([s[2]], [s[3]])[0] - O))] for s in v2] for k, v2 in web['lines'].items()},
            city=[[int(v) for v in np.round(to_xy([q[0]], [q[1]])[0] - O)] for q in (web['city'] if not isinstance(web['city'][0][0], list) else web['city'][0])])
j = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
out += struct.pack('<I', len(j)) + j
for arr, ty in ((sxy.ravel(), '<i4'), (zxy.ravel(), '<i4'), ([p[1] for p in trips], '<i4'), (z['pop'], '<u2'), ([len(p) - 1 for p in P], '<u2'), ([p[0] for p in P], '<u2'), (flat, '<u2'), ([p[0] for p in trips], '<u2'), (hops, '<u2')):
    out += np.asarray(arr).astype(ty).tobytes()
Path(sys.argv[1]).write_bytes(gzip.compress(bytes(out), 9))
print({k: v for k, v in head.items() if isinstance(v, int)}, 'routes', len(routes), 'lines', {k: len(v) for k, v in head['lines'].items()}, 'raw', len(out), 'gz', Path(sys.argv[1]).stat().st_size, 'conns', len(c))
