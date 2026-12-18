# /// script
# requires-python = ">=3.11"
# ///
"""Fetch the extra layers into data/extra.json:

- huts: DOC huts (DOC open data, CC BY 4.0): type, bunks, facilities, open or closed, bookable, link.
- free: DOC freedom camping sites (CC BY 4.0), as a point per site.
- poi: van services from OpenStreetMap (ODbL): dump stations, drinking water, toilets, showers, laundries,
  fuel, supermarkets, and camp sites that DOC does not run.

Only the South Island and Stewart Island are kept.

    uv run tools/extra.py
"""
import json
import math
import time
import pathlib
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOC = "https://services1.arcgis.com/3JjYDyG3oajxU6HO/arcgis/rest/services"
BBOX = (-47.4, 166.2, -40.4, 174.6)  # south, west, north, east
UA = {"User-Agent": "nz-south-island trip planner (github.com/Yarden-zamir/nz-south-island)"}


def get(url, data=None):
    req = urllib.request.Request(url, data=data, headers=UA)
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)


def arcgis(service, fields):
    out, offset = [], 0
    while True:
        q = urllib.parse.urlencode({"where": "1=1", "outFields": fields, "outSR": 4326, "f": "json", "resultOffset": offset, "resultRecordCount": 1000})
        d = get(f"{DOC}/{service}/FeatureServer/0/query?{q}")
        out += d["features"]
        if not d.get("exceededTransferLimit"):
            return out
        offset += len(d["features"])


def inside(lat, lng):
    return BBOX[0] <= lat <= BBOX[2] and BBOX[1] <= lng <= BBOX[3]


def hav(a, b):
    r = math.pi / 180
    h = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def norm(s):
    return "".join(c for c in (s or "").lower() if c.isalnum())


def huts():
    web = arcgis("DOC_Huts", "name,place,region,bookable,facilities,staticLink")
    assets = arcgis("DOC_Huts_Open_Data", "TechObjectName,SubObjectType,CharName2,CharValue2,CharName3,CharValue3,CharName4,CharValue4,CharName14,CharValue14")
    cat = []
    for f in assets:
        a, g = f["attributes"], f.get("geometry")
        if not g:
            continue
        ch = {a[f"CharName{i}"]: a[f"CharValue{i}"] for i in (2, 3, 4, 14) if a.get(f"CharName{i}")}
        cat.append(dict(name=a["TechObjectName"], kind=a["SubObjectType"], pos=(g["y"], g["x"]), status=ch.get("USER_STATUS"), fac=ch.get("WEB_FACILITIES_HUT"), bunks=ch.get("WEB_HUT_BUNKS"), public=ch.get("PUBLIC_USE")))
    out = []
    for f in web:
        a, g = f["attributes"], f.get("geometry")
        if not g or not inside(g["y"], g["x"]):
            continue
        p = (round(g["y"], 5), round(g["x"], 5))
        # the asset record of the same hut: the nearest within 300 m, preferring a matching name
        near = sorted((c for c in cat if hav(p, c["pos"]) < 0.3), key=lambda c: (norm(a["name"])[:8] not in norm(c["name"]), hav(p, c["pos"])))
        c = near[0] if near else {}
        bunks = (c.get("bunks") or "").split(" ")[0]
        out.append(dict(n=a["name"].strip(), lat=p[0], lng=p[1], place=a.get("place"), k=c.get("kind") or "", b=int(bunks) if bunks.isdigit() else None,
                        fac=a.get("facilities") or c.get("fac") or "", book=a.get("bookable") == "Yes", open=(c.get("status") or "OPEN") == "OPEN", url=a.get("staticLink")))
    # the web layer lists some huts twice
    seen, uniq = set(), []
    for h in out:
        key = (norm(h["n"]), round(h["lat"], 3), round(h["lng"], 3))
        if key not in seen:
            seen.add(key)
            uniq.append(h)
    for h in uniq:
        if h["url"] and h["url"].startswith("https://www.doc.govt.nz/link/"):
            h["url"] = h["url"][len("https://www.doc.govt.nz/link/"):].removesuffix(".aspx")
    return uniq


def ring_centre(rings):
    pts = [p for r in rings for p in r]
    return sum(p[1] for p in pts) / len(pts), sum(p[0] for p in pts) / len(pts)


def freedom():
    out = []
    for f in arcgis("DOC_FreedomCampingSites", "Name,Site_Category_Type,Condition_1,Condition_2,Condition_3,Condition_4,Status,Location"):
        a, g = f["attributes"], f.get("geometry")
        if not g or not g.get("rings"):
            continue
        lat, lng = ring_centre(g["rings"])
        if not inside(lat, lng):
            continue
        cond = [a[f"Condition_{i}"] for i in range(1, 5) if a.get(f"Condition_{i}")]
        out.append(dict(n=(a["Name"] or "").strip(), lat=round(lat, 5), lng=round(lng, 5), t=a.get("Site_Category_Type") or "", c=cond, s=a.get("Status") or "", loc=a.get("Location") or ""))
    return out


KINDS = {
    "dump": '["amenity"="sanitary_dump_station"]',
    "water": '["amenity"="drinking_water"]',
    "toilet": '["amenity"="toilets"]',
    "shower": '["amenity"="shower"]',
    "laundry": '["shop"="laundry"]',
    "fuel": '["amenity"="fuel"]',
    "food": '["shop"="supermarket"]',
    "park": '["tourism"="camp_site"]',
}
KEEP = ["name", "brand", "operator", "opening_hours", "fee", "charge", "website", "phone", "access", "shower", "drinking_water", "power_supply", "caravans", "toilets", "description"]


def osm(doc_camps):
    b = f"({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]})"
    body = "[out:json][timeout:180];(" + "".join(f"nwr{sel}{b};" for sel in KINDS.values()) + ");out center tags;"
    for attempt in range(6):
        url = ("https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter")[attempt % 2]
        try:
            d = get(url, urllib.parse.urlencode({"data": body}).encode())
            break
        except Exception as e:
            print("overpass", url, e)
            time.sleep(10 * (attempt + 1))
    else:
        raise SystemExit("Overpass did not answer")
    out = []
    for e in d["elements"]:
        t = e.get("tags", {})
        lat, lng = (e["lat"], e["lon"]) if "lat" in e else (e["center"]["lat"], e["center"]["lon"])
        for kind in [k for k, sel in KINDS.items() if t.get(sel.split('"')[1]) == sel.split('"')[3]]:
            item = one(kind, t, lat, lng, doc_camps)
            if item:
                out.append(item)
    return out


def one(kind, t, lat, lng, doc_camps):
    """One map item for one kind of an OSM element; None when it is private or a DOC campsite."""
    if t.get("access") in ("private", "no", "customers") and kind != "fuel":
        return None
    if kind == "park":
        op = ((t.get("operator") or "") + " " + (t.get("name") or "")).lower()
        if "department of conservation" in op or "doc " in op or "conservation campsite" in op or any(hav((lat, lng), (c["lat"], c["lng"])) < 0.3 for c in doc_camps):
            return None  # DOC's own campsites are already on the map
    keep = ["name", "fee", "opening_hours"] if kind in ("toilet", "water", "dump") else ["name", "brand", "opening_hours"] if kind in ("fuel", "food") else KEEP
    tags = {k: t[k] for k in keep if k in t and k not in ("access", "phone", "description")}
    return dict(k=kind, lat=round(lat, 5), lng=round(lng, 5), **tags)


def main():
    camps = json.loads((ROOT / "data" / "camps.json").read_text())
    data = dict(huts=huts(), free=freedom(), poi=osm(camps))
    (ROOT / "data" / "extra.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print({k: len(v) for k, v in data.items()})
    from collections import Counter
    print(Counter(p["k"] for p in data["poi"]), Counter(h["k"] for h in data["huts"]))


if __name__ == "__main__":
    main()
