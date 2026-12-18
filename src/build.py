# /// script
# requires-python = ">=3.11"
# ///
"""Build the site from data/ and src/.

Writes:
- site/index.html: the installable app (vendored Leaflet and fonts, service worker, map packs).
- site/sw.js and site/manifest.webmanifest.
- build/nz-plan.html: one self-contained file with Leaflet and fonts from CDNs, for sharing as a single page.

    uv run src/build.py
"""
import hashlib
import json
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DATA = ROOT / "data"


def load(name):
    return json.loads((DATA / name).read_text())


# A loop whose DOC line starts deep in the backcountry: start it at its car park (OSM: Kepler Track Car Park), and walk
# it the usual way, up to Luxmore Hut first.
LOOP_START = {709094: ((-45.4427, 167.6901), True)}


def hav(a, b):
    import math
    r = math.pi / 180
    h = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def start_loop_at(t, at, reverse=False):
    """Rotate a loop's main line and its height profile so that both begin at the point nearest `at`."""
    line = t["lines"][0]
    if hav(line[-1], t["start"]) < hav(line[0], t["start"]):
        line = line[::-1]
    k = min(range(len(line)), key=lambda i: hav(line[i], at))
    cum = [0.0]
    for a, b in zip(line, line[1:]):
        cum.append(cum[-1] + hav(a, b))
    shift = round(cum[k] / cum[-1] * (len(t["profile"]) - 1))
    t["lines"][0] = line[k:] + line[1:k + 1]
    t["profile"] = t["profile"][shift:] + t["profile"][1:shift + 1]
    if reverse:
        t["lines"][0] = t["lines"][0][::-1]
        t["profile"] = t["profile"][::-1]
    t["start"] = t["end"] = [round(line[k][0], 5), round(line[k][1], 5)]
    t["loop"] = True


def data_json():
    tracks, content = load("tracks.json"), load("content.json")
    tracks = [t for t in tracks if str(t["id"]) in content["meta"]]  # tracks without curated notes are left out on purpose
    for t in tracks:
        t["intro"] = (t["intro"] or "").strip()
        if t["id"] in LOOP_START:
            start_loop_at(t, *LOOP_START[t["id"]])
    data = dict(tracks=tracks, camps=load("camps.json"), routes=load("routes.json"), base=load("basemap.json"), C=content)
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


APP_HEAD = """<meta name="theme-color" content="#0e3b32">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="NZ South">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="description" content="תוכנית טרקים וריצות באי הדרומי של ניו זילנד: מפת Topo50 שעובדת בלי רשת, 60 שבילי DOC, חניונים, תוכנית לפי ימים ותחזית.">
<link rel="stylesheet" href="vendor/fonts/fonts.css">
<link rel="stylesheet" href="vendor/leaflet.min.css">"""

ONE_HEAD = """<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700&family=Rubik:wght@600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">"""


ICONS = ROOT / "src" / "icons"
STATUS = {"🟢": ("circle-check", "ok"), "⚪": ("circle", "alt"), "🟠": ("circle-alert", "warn"), "🔴": ("triangle-alert", "bad"), "💎": ("gem", "gemc")}


def ic(name, cls=""):
    assert (ICONS / f"{name}.svg").exists(), name
    return f'<svg class="ic{" " + cls if cls else ""}" aria-hidden="true"><use href="#i-{name}"/></svg>'


def sprite():
    """One hidden SVG with a symbol per Lucide icon; <use href="#i-NAME"/> draws it in currentColor."""
    out = []
    for f in sorted(ICONS.glob("*.svg")):
        inner = re.search(r"<svg[^>]*>(.*)</svg>", f.read_text(), re.S).group(1)
        inner = re.sub(r"\s+", " ", inner).strip()
        out.append(f'<symbol id="i-{f.stem}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{inner}</symbol>')
    return '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">' + "".join(out) + "</svg>"


def icons_in_html(h):
    """{{name}} tokens and the status emoji in the page markup become icons; scripts and styles stay as they are."""
    parts = re.split(r"(<script>.*?</script>|<style>.*?</style>)", h, flags=re.S)
    for i in range(0, len(parts), 2):
        p = re.sub(r"\{\{([a-z0-9-]+)\}\}", lambda m: ic(m.group(1)), parts[i])
        for e, (n, c) in STATUS.items():
            p = p.replace(e + " ", ic(n, c) + " ").replace(e, ic(n, c))
        parts[i] = p
    return "".join(parts)


def page(app):
    h = (ROOT / "src" / "template.html").read_text()
    assert h.count("__DATA__") == 1 and h.count("<!--HEAD-->") == 1 and h.count("<!--LEAFLET-->") == 1
    h = h.replace("<!--HEAD-->", APP_HEAD if app else ONE_HEAD)
    h = h.replace("<!--LEAFLET-->", '<script src="vendor/leaflet.min.js"></script>' if app else '<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>')
    h = icons_in_html(h)
    assert h.count("<!--STYLE-->") == 1
    h = h.replace("<!--STYLE-->", (ROOT / "src" / "style.css").read_text())
    assert h.count('<body class="mapmode">') == 1
    h = h.replace('<body class="mapmode">', '<body class="mapmode">\n' + sprite(), 1)
    h = h.replace("__APP__", "true" if app else "false")
    assert h.count("<!--APP-->") == 1
    h = h.replace("<!--APP-->", "<script>\n" + (ROOT / "src" / "app.js").read_text().replace("</", "<\\/") + "</script>")
    return h.replace("__DATA__", data_json())


def check_js(html, name):
    """node --check on every inline script"""
    tmp = ROOT / "build" / "check.js"
    for i, js in enumerate(re.findall(r"<script>(.*?)</script>", html, re.S)):
        tmp.write_text(js)
        r = subprocess.run(["node", "--check", str(tmp)], capture_output=True, text=True)
        if r.returncode:
            raise SystemExit(f"{name} script {i}: {r.stderr}")
    tmp.unlink()


def main():
    (ROOT / "build").mkdir(exist_ok=True)
    index = page(True)
    one = page(False)
    check_js(index, "index.html")
    (SITE / "index.html").write_text(index)
    (SITE / "extra.json").write_text((DATA / "extra.json").read_text())
    (ROOT / "build" / "nz-plan.html").write_text(one)

    manifest = {
        "name": "האי הדרומי: טרקים וריצות",
        "short_name": "NZ South",
        "description": "מפת Topo50 אופליין, שבילי DOC, חניונים ותוכנית לטיול באי הדרומי",
        "lang": "he",
        "dir": "rtl",
        "id": "./",
        "start_url": "./",
        "scope": "./",
        "display": "standalone",
        "background_color": "#0e3b32",
        "theme_color": "#0e3b32",
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
            {"src": "icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any"},
        ],
    }
    (SITE / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=1))

    pre = ["./", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "tiles/index.json", "extra.json",
           "vendor/leaflet.min.js", "vendor/leaflet.min.css", "vendor/images/layers.png", "vendor/images/layers-2x.png", "vendor/fonts/fonts.css"]
    pre += sorted(f"vendor/fonts/{p.name}" for p in (SITE / "vendor" / "fonts").glob("*.woff2"))
    h = hashlib.sha256()
    for u in pre:
        f = SITE / ("index.html" if u == "./" else u)
        h.update(u.encode() + f.read_bytes())
    sw = (ROOT / "src" / "sw.js").read_text().replace("__VERSION__", "nz-" + h.hexdigest()[:12]).replace("__PRECACHE__", json.dumps(pre))
    (SITE / "sw.js").write_text(sw)
    print(f"index.html {len(index) // 1024} KiB, nz-plan.html {len(one) // 1024} KiB, precache {len(pre)} files")


if __name__ == "__main__":
    main()
