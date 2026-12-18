# /// script
# requires-python = ">=3.11"
# ///
"""Fetch the Lucide icons the site uses into src/icons/ (ISC licence, pinned version).

src/build.py turns them into one inline SVG sprite: <use href="#i-NAME"/>.

    uv run tools/icons.py
"""
import pathlib
import re
import urllib.request

VERSION = "0.469.0"
NAMES = """map calendar-days footprints info mountain-snow hard-drive-download download smartphone locate-fixed layers
navigation-2 share-2 external-link copy refresh-cw x search tent star gem caravan sun moon sun-moon cloud cloud-sun
cloud-fog cloud-drizzle cloud-rain cloud-snow cloud-lightning droplets wind mountain snowflake triangle-alert
circle-alert circle-check circle check arrow-left lightbulb book-open backpack house flag telescope sparkles flashlight
plane-landing binoculars fish bird bath sailboat ship waves zap eye compass landmark trash-2 map-pin route wifi-off
chevron-left ban toilet shower-head washing-machine fuel shopping-cart glass-water arrow-down-to-line tent-tree bed-double flame""".split()

out = pathlib.Path(__file__).resolve().parent.parent / "src" / "icons"
out.mkdir(exist_ok=True)
base = f"https://unpkg.com/lucide-static@{VERSION}"
for n in NAMES:
    f = out / f"{n}.svg"
    if not f.exists():
        svg = urllib.request.urlopen(f"{base}/icons/{n}.svg", timeout=30).read().decode()
        assert "<svg" in svg, n
        f.write_text(svg)
(out / "LICENSE").write_text(urllib.request.urlopen(f"{base}/LICENSE", timeout=30).read().decode())
(out / "VERSION").write_text(f"lucide-static {VERSION}\n")
print(len(NAMES), "icons")
