# Baut ein Kartenpaket fuer die Strecken in Apex: Wege, Flaechen, Hoehen rund um einen Startpunkt.
# Das Paket enthaelt den Startpunkt. Es gehoert nur aufs eigene Handy, nie in dieses oeffentliche Repo.
# Aufruf: python3 tools/karte.py laden <ordner> <breite> <laenge>           holt die Rohdaten (Overture Maps, Copernicus GLO-30)
#         python3 tools/karte.py packen <ordner> <breite> <laenge> <name> <kurz> <ziel.json>
# Braucht pyarrow, shapely, numpy, opencv-python-headless, rasterio.
import sys, os, json, math, collections, urllib.request
import numpy as np, pyarrow.parquet as pq

RADIUS, AUSGABE = 4800, '2026-12-16.0'
was, ordner, lat0, lon0 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
KX, KY = 111320 * math.cos(math.radians(lat0)), 110574
xy = lambda a: np.column_stack([(a[:, 0] - lon0) * KX, (a[:, 1] - lat0) * KY])
THEMEN = {'segment': 'transportation', 'land_use': 'base', 'land': 'base', 'water': 'base', 'place': 'places', 'division': 'divisions'}
eck = (math.floor(lat0), math.floor(lon0))
kachel = f'Copernicus_DSM_COG_10_N{eck[0]:02d}_00_E{eck[1]:03d}_00_DEM'

if was == 'laden':
    import pyarrow.fs as fs, pyarrow.dataset as ds
    f = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'), tls_ca_file_path=os.environ.get('SSL_CERT_FILE'))
    os.makedirs(ordner, exist_ok=True); r = RADIUS * 1.1
    # Grob gerundet, damit die Abfrage den Startpunkt nicht verraet
    x0, x1, y0, y1 = math.floor((lon0 - r / KX) * 50) / 50, math.ceil((lon0 + r / KX) * 50) / 50, math.floor((lat0 - r / KY) * 50) / 50, math.ceil((lat0 + r / KY) * 50) / 50
    B = lambda k: ds.field('bbox', k)
    for t, th in THEMEN.items():
        d = ds.dataset(f'overturemaps-us-west-2/release/{AUSGABE}/theme={th}/type={t}/', filesystem=f, format='parquet')
        T = d.to_table(filter=(B('xmin') < x1) & (B('xmax') > x0) & (B('ymin') < y1) & (B('ymax') > y0)); pq.write_table(T, f'{ordner}/{t}.parquet'); print(t, T.num_rows)
    urllib.request.urlretrieve(f'https://copernicus-dem-30m.s3.amazonaws.com/{kachel}/{kachel}.tif', f'{ordner}/dem.tif'); sys.exit()

import cv2, rasterio, shapely
from shapely import wkb, STRtree
from shapely.ops import substring
from rasterio.windows import from_bounds
name, kurz, ziel = sys.argv[5:8]
lade = lambda t: pq.read_table(f'{ordner}/{t}.parquet').to_pylist()
geo = lambda r: shapely.transform(wkb.loads(r['geometry']), xy)
box = shapely.box(-RADIUS, -RADIUS, RADIUS, RADIUS)

# Hoehen: das Modell sieht Daecher und Baumkronen mit. Oeffnen und Glaetten holt den Boden grob zurueck.
with rasterio.open(f'{ordner}/dem.tif') as q:
    r = RADIUS * 1.08; w = from_bounds(lon0 - r / KX, lat0 - r / KY, lon0 + r / KX, lat0 + r / KY, q.transform); w = w.round_offsets().round_lengths()
    Z, tr = q.read(1, window=w).astype('float32'), q.window_transform(w)
Z = cv2.GaussianBlur(cv2.morphologyEx(Z, cv2.MORPH_OPEN, np.ones((3, 3), 'uint8')), (0, 0), 2)
def hoehe(p):
    c = (p[:, 0] / KX + lon0 - tr.c) / tr.a - .5; r = (p[:, 1] / KY + lat0 - tr.f) / tr.e - .5
    return cv2.remap(Z, c.astype('float32')[None], r.astype('float32')[None], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0]

# Flaechen
nutz, land, wasser = lade('land_use'), lade('land'), lade('water')
flaeche = lambda L, ok: [g for g in (geo(r) for r in L if ok(r)) if g.geom_type in ('Polygon', 'MultiPolygon') and g.is_valid]
ort = shapely.union_all(flaeche(nutz, lambda r: r['subtype'] in ('residential', 'developed', 'education', 'medical')))
wald = shapely.union_all(flaeche(land, lambda r: r['subtype'] == 'forest'))
gruen = shapely.union_all(flaeche(nutz, lambda r: r['subtype'] in ('park', 'recreation', 'cemetery', 'golf') and r['class'] not in ('bunker', 'green', 'tee')))
see = shapely.union_all(flaeche(wasser, lambda r: r['class'] != 'swimming_pool'))
for g in (ort, wald): shapely.prepare(g)
laeden = STRtree([p for p in (geo(r) for r in lade('place') if (r['confidence'] or 0) > .5)])

# Wege
KLASSE = {k: i for i, k in enumerate(['track', 'path', 'footway', 'cycleway', 'residential', 'living_street', 'service', 'unclassified', 'tertiary', 'secondary', 'primary', 'steps', 'pedestrian', 'bridleway', 'unknown'])}
FEST = {'paved': 1, 'paving_stones': 1, 'metal': 1, 'gravel': 2, 'unpaved': 2, 'dirt': 3}
def regel(L, a, b):  # gilt der Eintrag fuer den groesseren Teil von a bis b?
    for e in L or []:
        v = e.get('between')
        if not v or min(b, v[1]) - max(a, v[0]) > (b - a) / 2: yield e
def zu_fuss(r, a, b):
    if r['class'] not in KLASSE: return False
    frei = zu = False
    for e in regel(r['access_restrictions'], a, b):
        w = e.get('when') or {}; m = w.get('mode') or []; privat = {'as_private', 'as_employee'} & set(w.get('recognized') or []) or {'as_customer', 'at_facility'} & set(w.get('using') or [])
        if w.get('heading') or w.get('during'): continue
        if e['access_type'] != 'denied' and 'foot' in m and not privat: frei = True
        elif e['access_type'] == 'denied' and (not m or 'foot' in m): zu = True
        elif privat and not m: zu = True
        if e['access_type'] == 'denied' and 'foot' in m: return False
    for e in regel(r['road_flags'], a, b):
        if {'is_under_construction', 'is_abandoned', 'is_indoor'} & set(e['values']): return False
    if r['subclass'] in ('driveway', 'parking_aisle', 'link') and not frei: return False
    return frei or not zu

segmente = [r for r in lade('segment') if r['subtype'] == 'road']
laut = STRtree([geo(r) for r in segmente if r['class'] in ('primary', 'secondary', 'trunk', 'motorway')])
knoten, K, kreuz, namen, N, kanten = {}, [], [], {'': 0}, [''], []
def knot(i, p):
    if i not in knoten: knoten[i] = len(K); K.append(p); kreuz.append(0)
    return knoten[i]
for r in segmente:
    g = geo(r)
    if not g.intersects(box) or r['class'] in ('motorway',): continue
    L = g.length; C = sorted(r['connectors'], key=lambda c: c['at'])
    for a, b in zip(C, C[1:]):
        s = substring(g, a['at'], b['at'], normalized=True)
        if s.geom_type != 'LineString' or not s.within(box): continue
        auto = {'primary': 2, 'secondary': 2, 'trunk': 2, 'tertiary': 1}.get(r['class'], 0)
        if not zu_fuss(r, a['at'], b['at']):
            if not auto: continue
        P = np.array(s.coords); u = knot(a['connector_id'], P[0]); v = knot(b['connector_id'], P[-1])
        for k in (u, v): kreuz[k] = max(kreuz[k], auto)
        if u == v or not zu_fuss(r, a['at'], b['at']): continue
        m = s.interpolate(.5, normalized=True); klasse = KLASSE[r['class']]
        fest = next((FEST.get(e['value'], 0) for e in regel(r['road_surface'], a['at'], b['at'])), 0)
        if not fest and klasse in (4, 5, 6, 7, 8, 9, 10, 12): fest = 1
        lage = 1 if ort.contains(m) else 2 if wald.contains(m) else 0
        nah = klasse not in (9, 10) and s.length > 25 and all(len(laut.query(s.interpolate(q, normalized=True).buffer(14), 'intersects')) for q in (.2, .5, .8))
        stadt = len(laeden.query(m.buffer(90), 'intersects')) >= 14
        n = (r['names'] or {}).get('primary') or ''
        if n not in namen: namen[n] = len(N); N.append(n)
        S = np.array(s.simplify(1.2).segmentize(60).coords); z = hoehe(S)
        kanten.append([u, v, klasse, fest, lage | (4 if nah else 0) | (8 if stadt else 0), namen[n], S, z])

# Nur was vom Start aus erreichbar ist
nb = collections.defaultdict(list)
for e in kanten: nb[e[0]].append(e[1]); nb[e[1]].append(e[0])
start = min((k for k in nb), key=lambda k: math.hypot(*K[k])); da, off = {start}, [start]
rest = set(nb)
def gebiet(s):
    da, off = {s}, [s]
    while off:
        for q in nb[off.pop()]:
            if q not in da: da.add(q); off.append(q)
    return da
gross = max((gebiet(s) for s in sorted(rest, key=lambda k: math.hypot(*K[k]))[:12]), key=len)
kanten = [e for e in kanten if e[0] in gross]; neu = {k: i for i, k in enumerate(sorted(gross))}
delta = lambda S, z=None: [int(x) for x in np.diff(np.vstack([np.zeros(2 if z is None else 3), np.round(np.column_stack([S * 2] + ([z * 2] if z is not None else [])))]), axis=0).ravel()]  # halbe Meter, als Unterschiede
def polys(g, eps, klein):
    g = shapely.make_valid(g.intersection(box).simplify(eps)); out = []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type == 'Polygon' and p.area > klein: out.append([delta(np.array(q.coords)) for q in [p.exterior, *[i for i in p.interiors if shapely.Polygon(i).area > klein]]])
    return out
fluss = [delta(np.array(p.coords)) + [1 if r['subtype'] == 'river' else 0] for r in wasser if r['subtype'] in ('river', 'stream', 'canal') for g in [geo(r).intersection(box).simplify(3)] for p in getattr(g, 'geoms', [g]) if p.geom_type == 'LineString' and p.length > 60]
orte = {}
for r in lade('division'):
    if r['subtype'] in ('locality', 'macrohood', 'neighborhood') and r['names'] and (r['class'] or r['subtype'] != 'locality'):
        p = geo(r)
        if p.within(box): orte[r['names']['primary']] = [round(p.x), round(p.y), {'city': 0, 'town': 0, 'village': 1}.get(r['class'], 1 if r['subtype'] == 'macrohood' else 2)]
gipfel = [[round(p.x), round(p.y), r['names']['primary']] for r in land if r['class'] == 'peak' and r['names'] for p in [geo(r)] if p.within(box)]
P = {'apexKarte': 1, 'id': kurz, 'name': name, 'lat': lat0, 'lon': lon0, 'kx': round(KX, 2), 'ky': KY, 'r': RADIUS, 'stand': AUSGABE[:10], 'namen': N,
     'kreuz': [kreuz[k] for k in sorted(gross)], 'wege': [[neu[e[0]], neu[e[1]], *e[2:6], delta(e[6], e[7])] for e in kanten],
     'flaechen': {'ort': polys(ort, 6, 3000), 'wald': polys(wald, 5, 1500), 'gruen': polys(gruen, 5, 2500), 'see': polys(see, 2, 250)}, 'fluss': fluss, 'orte': [[*v, k] for k, v in orte.items()], 'gipfel': gipfel}
json.dump(P, open(ziel, 'w'), ensure_ascii=False, separators=(',', ':'))
print(name, 'Kreuzungen', len(gross), 'von', len(nb), 'Wege', len(kanten), 'km', round(sum(np.hypot(*np.diff(e[6], axis=0).T).sum() for e in kanten) / 1000), 'Start-Abstand m', round(min(math.hypot(*K[k]) for k in gross)), 'KB', os.path.getsize(ziel) // 1024, 'Hoehe', round(float(min(e[7].min() for e in kanten))), round(float(max(e[7].max() for e in kanten))))
