# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.49"]
# ///
"""Check the app in Chrome: the page, the service worker, map packs, offline reload, the tile fallback,
"where am I", deep links and GPX.

    uv run tools/check.py                      # serves site/ on 127.0.0.1:8765
    uv run tools/check.py --url https://host/  # checks a deployed copy
"""
import argparse
import functools
import http.server
import pathlib
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument("--url")
ap.add_argument("--packs", default="base-1,base-2,chch,kaik", help="packs to download in the test")
ap.add_argument("--shots", default=str(ROOT / "build"))
args = ap.parse_args()

url = args.url
if not url:
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=str(ROOT / "site"))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:8765/"

fails = []


def ok(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


def loaded_tiles(page):
    return page.evaluate("""() => [...document.querySelectorAll('.leaflet-tile-pane img')].filter(i => i.complete && i.naturalWidth > 0).length""")


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    ctx = browser.new_context(viewport={"width": 412, "height": 900}, device_scale_factor=2, is_mobile=True, has_touch=True,
                              geolocation={"latitude": -44.7262, "longitude": 168.1716}, permissions=["geolocation"], locale="he-IL")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url, wait_until="load")
    page.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller !== null", timeout=30000)
    ok(True, "service worker controls the page")
    ok(page.locator("#offbtn").is_visible(), "offline button visible")
    manifest = page.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
    ok(manifest["display"] == "standalone" and any(i["sizes"] == "512x512" for i in manifest["icons"]), "manifest is installable")
    page.wait_for_selector("#offslot .offhint", state="attached", timeout=15000)
    ok("לא שמורות" in page.inner_text("#offslot"), "the sheet offers to download the maps")

    # tap a track on the map: the sheet opens with its details, and Back closes it
    tid = page.evaluate("DATA.tracks.find(t => t.name.startsWith('Roys Peak')).id")
    page.evaluate(f"(() => {{ const l = DATA.tracks.find(t => t.id == {tid}).lines[0]; __map.setView(l[Math.floor(l.length / 2)], 14, {{animate: false}}) }})()")
    page.wait_for_timeout(1200)
    x, y = page.evaluate(f"""(() => {{ const t = DATA.tracks.find(t => t.id == {tid}), l = t.lines[0], q = l[Math.floor(l.length / 2)];
      const pt = __map.latLngToContainerPoint(q), r = document.getElementById('map').getBoundingClientRect(); return [r.left + pt.x + 7, r.top + pt.y + 7] }})()""")
    page.touchscreen.tap(x, y)
    page.wait_for_timeout(1200)
    state = page.evaluate("document.getElementById('sheet').dataset.state")
    head = page.inner_text("#panel .ph")
    ok(state == "half" and "Roys Peak" in head, f"a tap near a track opens its sheet (state {state}, {head!r}, {page.evaluate('location.hash')}, {x:.0f},{y:.0f}, z{page.evaluate('__map.getZoom()')})")
    box = page.locator("#panel .acts").bounding_box()
    ok(box is not None and box["y"] + box["height"] < 900, "the track's actions are on screen without scrolling")
    page.go_back()
    page.wait_for_timeout(600)
    ok(page.evaluate("document.getElementById('sheet').dataset.state") == "peek", "Back closes the track")

    # the sheet follows a finger from anywhere on it, not only the handle
    cdp = ctx.new_cdp_session(page)
    box = page.locator("#sheet").bounding_box()
    y0 = box["y"] + 110
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 200, "y": y0}]})
    for i in range(1, 13):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 200, "y": y0 - 30 * i}]})
        page.wait_for_timeout(16)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait_for_timeout(500)
    ok(page.evaluate("document.getElementById('sheet').dataset.state") != "peek", "dragging the body of the sheet opens it")
    cdp.detach()
    page.evaluate("history.pushState(null, '', '#'); dispatchEvent(new PopStateEvent('popstate'))")
    page.wait_for_timeout(400)

    # download a few packs through the dialog
    page.click("#offbtn")
    page.wait_for_function("document.querySelectorAll('#packs input').length > 10")
    page.wait_for_timeout(800)
    want = args.packs.split(",")
    page.evaluate("""want => document.querySelectorAll('#packs input').forEach(i => i.checked = want.includes(i.value))""", want)
    page.click("#dlsel")
    page.wait_for_function("/נשמרו|שמורות/.test(document.querySelector('#dlmsg').textContent)", timeout=180000)
    have = page.evaluate("""async () => { const c = await caches.open('tiles'); return (await c.keys()).length }""")
    ok(have > 50, f"tiles stored from the chosen packs: {have}")
    page.screenshot(path=f"{args.shots}/check-offline-dialog.png")
    page.click("#offclose")

    # offline: reload, open a region whose pack is saved
    ctx.set_offline(True)
    page.reload(wait_until="load")
    ok(page.locator("#net").is_visible(), "offline badge shows")
    page.goto(url + "#r=kaik")
    page.reload(wait_until="load")
    page.wait_for_timeout(2500)
    n = loaded_tiles(page)
    ok(n >= 4, f"offline map tiles drawn for Kaikōura: {n}")
    ok("Kaik" in page.inner_text("#panel"), "deep link opens the region offline")
    page.screenshot(path=f"{args.shots}/check-offline-region.png")
    # zoom past the pack: the worker enlarges a saved tile
    page.goto(url + "#t=" + str(page.evaluate("DATA.tracks.find(t => DATA.C.meta[t.id].r === 'kaik').id")))
    page.reload(wait_until="load")
    page.wait_for_timeout(2500)
    ok(loaded_tiles(page) >= 4, f"offline track map drawn: {loaded_tiles(page)}")
    # zoom past the pack (z15): the worker enlarges a saved tile
    page.evaluate("() => { const t = DATA.tracks.find(t => DATA.C.meta[t.id].r === 'kaik'); window.__map.setView(t.start, 17) }")
    page.wait_for_timeout(3000)
    ok(loaded_tiles(page) >= 4, f"offline z17 tiles enlarged from saved ones: {loaded_tiles(page)}")
    page.screenshot(path=f"{args.shots}/check-z17.png")

    # where am I (GPS only), offline
    page.click("#locate")
    page.wait_for_selector("#panel .me, #relocate", timeout=15000)
    txt = page.inner_text("#panel")
    ok("אתם כאן" in txt and "חניוני DOC קרובים" in txt, "where am I lists nearby places offline")
    page.screenshot(path=f"{args.shots}/check-where.png")

    # GPX offline
    page.click("[data-view=tracks]")
    with page.expect_download() as d:
        page.click("#v-tracks [data-gpxall]")
    path = d.value.path()
    body = pathlib.Path(path).read_text()
    ok(body.count("<trk>") >= 50 and "<wpt" in body, f"GPX of all tracks: {body.count('<trk>')} tracks")
    ctx.set_offline(False)

    # weather online
    page.goto(url + "#r=wan")
    page.reload(wait_until="load")
    page.wait_for_function("document.querySelector('[data-wx]') && document.querySelector('[data-wx] .wx')", timeout=30000)
    ok(True, "weather loads online")
    page.screenshot(path=f"{args.shots}/check-weather.png", full_page=False)
    # DOC huts on a track, a hut card, and the van layer
    page.goto(url + "#t=708770")
    page.reload(wait_until="load")
    page.wait_for_function("document.querySelectorAll('#panel [data-go^=h]').length > 3", timeout=20000)
    ok(True, "huts listed along Travers-Sabine")
    page.click('#panel [data-go^=h]')
    page.wait_for_timeout(1500)
    ok("מיטות" in page.inner_text("#panel") and "DOC" in page.inner_text("#panel"), "a hut card shows bunks and its DOC page")
    page.evaluate("history.pushState(null, '', '#'); dispatchEvent(new PopStateEvent('popstate'))")
    page.click("#layersbtn")
    page.click("[data-layer=van]")
    page.click("#layersbtn")
    page.evaluate("__map.setView([-44.698, 169.135], 14, {animate: false})")
    page.wait_for_timeout(1500)
    n = page.evaluate("document.querySelectorAll('.mk.v').length")
    ok(n > 5, f"van services drawn in Wānaka: {n}")
    ok(not errors, "no page errors: " + "; ".join(errors))
    browser.close()

print("ALL PASS" if not fails else f"{len(fails)} FAILED")
raise SystemExit(1 if fails else 0)
