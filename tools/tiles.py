# /// script
# requires-python = ">=3.11"
# ///
"""Build the offline map packs from LINZ Topo50 tiles (CC BY 4.0).

A pack holds the tiles of one area. Its layout: 4 bytes little-endian header length, a JSON header
{"v":1,"tiles":[[z,x,y,offset,length],...]}, then the tile bytes. Offsets count from the end of the header.

- base: South Island at z6-9, and the driving route at z10-12 (one tile either side).
- one pack per region: its tracks at z12-14 (one tile either side) and z15 (the tiles the line crosses).

Fetched tiles stay in tiles-cache/ so a rebuild downloads only new tiles.
Writes tiles-out/<pack>.pack and site/tiles/index.json.

    uv run tools/tiles.py            # fetch and pack
    uv run tools/tiles.py --count    # only count the tiles
"""
import concurrent.futures as cf
import hashlib
import json
import math
import pathlib
import struct
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = "https://basemaps.linz.govt.nz/v1/tiles/topo-raster/WebMercatorQuad/{z}/{x}/{y}.webp"
CACHE = ROOT / "tiles-cache"
OUT = ROOT / "tiles-out"
# LINZ serves uncached tiles only with an API key. Its own site makes a temporary key from a ULID, valid for
# 90 days; this does the same.
KEY = "c" + __import__("subprocess").run(["uv", "run", "--no-project", "--with", "python-ulid", "python", "-c", "import ulid;print(str(ulid.ULID()).lower())"], capture_output=True, text=True, check=True).stdout.strip()
MAX_PACK = 24 * 1024 * 1024  # a static file on the edge takes at most 25 MiB


def load(name):
    return json.loads((ROOT / "data" / name).read_text())


def xy(lat, lon, z):
    n = 2**z
    r = math.radians(lat)
    return int((lon + 180) / 360 * n), int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n)


def densify(line, z):
    step = 360 / 2**z / 4
    out = []
    for a, b in zip(line, line[1:]):
        k = max(1, int(max(abs(a[0] - b[0]), abs(a[1] - b[1])) / step))
        out += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
    return out + [tuple(line[-1])] if line else out


def corridor(lines, zooms, pad):
    s = set()
    for z in zooms:
        for line in lines:
            for lat, lon in densify(line, z):
                x, y = xy(lat, lon, z)
                s |= {(z, x + dx, y + dy) for dx in range(-pad, pad + 1) for dy in range(-pad, pad + 1)}
    return s


def plan():
    content, tracks, routes = load("content.json"), load("tracks.json"), load("routes.json")
    tracks = [t for t in tracks if str(t["id"]) in content["meta"]]
    base = set()
    for z in range(6, 10):
        x0, y0 = xy(-40.3, 166.2, z)
        x1, y1 = xy(-47.4, 174.6, z)
        base |= {(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}
    base |= corridor([r["line"] for r in routes.values()], range(10, 13), 1)
    packs = {"base": base}
    seen = set(base)
    for r in content["regions"]:
        lines = [l for t in tracks if content["meta"][str(t["id"])]["r"] == r for l in t["lines"]]
        s = (corridor(lines, range(12, 15), 1) | corridor(lines, [15], 0)) - seen
        if s:
            packs[r] = s
            seen |= s
    return content, packs


def fetch(t):
    z, x, y = t
    f = CACHE / f"{z}/{x}/{y}.webp"
    if f.exists():
        return t, f.read_bytes()
    for attempt in range(5):
        try:
            req = urllib.request.Request(URL.format(z=z, x=x, y=y) + "?api=" + KEY, headers={"User-Agent": "nz-south-island offline pack builder"})
            with urllib.request.urlopen(req, timeout=60) as res:
                if res.status == 204:
                    return t, b""
                b = res.read()
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(b)
            return t, b
        except urllib.error.HTTPError as e:
            if e.code == 400 and b"API Key" in e.read():
                raise SystemExit(f"LINZ refused the API key at {z}/{x}/{y}")
            if e.code in (400, 404):
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_bytes(b"")
                return t, b""  # no map there: open sea, or outside the layer
            time.sleep(2 * (attempt + 1))
        except Exception:
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"tile {z}/{x}/{y} failed")


def write_pack(name, tiles):
    header, data, off = [], [], 0
    for (z, x, y), b in sorted(tiles.items()):
        if not b:
            continue
        header.append([z, x, y, off, len(b)])
        data.append(b)
        off += len(b)
    h = json.dumps({"v": 1, "tiles": header}, separators=(",", ":")).encode()
    blob = struct.pack("<I", len(h)) + h + b"".join(data)
    (OUT / f"{name}.pack").write_bytes(blob)
    return {"file": f"{name}.pack", "bytes": len(blob), "tiles": len(header), "sha256": hashlib.sha256(blob).hexdigest()}


def main():
    content, packs = plan()
    for k, v in packs.items():
        print(f"{k}: {len(v)} tiles")
    print("total", sum(map(len, packs.values())))
    if "--count" in sys.argv:
        return
    OUT.mkdir(exist_ok=True)
    index = {"source": "LINZ Topo50 / Topo250 (CC BY 4.0)", "url": URL, "packs": []}
    with cf.ThreadPoolExecutor(6) as ex:
        for name, want in packs.items():
            got = dict(ex.map(fetch, sorted(want)))
            # split a region over several files if it outgrows one static file
            parts, cur, size = [], {}, 0
            for t, b in sorted(got.items()):
                if size + len(b) > MAX_PACK and cur:
                    parts.append(cur)
                    cur, size = {}, 0
                cur[t] = b
                size += len(b)
            parts.append(cur)
            for i, part in enumerate(parts):
                pname = name if len(parts) == 1 else f"{name}-{i + 1}"
                meta = write_pack(pname, part)
                meta.update(id=pname, region=name, label=content["regions"][name]["name"] if name in content["regions"] else "base")
                index["packs"].append(meta)
                print(f"{pname}: {meta['tiles']} tiles, {meta['bytes'] / 1e6:.1f} MB", flush=True)
    (ROOT / "site" / "tiles").mkdir(parents=True, exist_ok=True)
    (ROOT / "site" / "tiles" / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1))
    print("total MB", sum(p["bytes"] for p in index["packs"]) / 1e6)
    (ROOT / "tools" / "maps.sha256").write_text("".join(f"{p['sha256']}  {p['file']}\n" for p in index["packs"]))


if __name__ == "__main__":
    main()
