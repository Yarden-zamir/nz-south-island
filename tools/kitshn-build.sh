#!/bin/sh
# Put the offline map packs in site/tiles/. They are release assets, not Git files: about 140 MB.
# tools/maps.sha256 names each pack and its checksum; the release tag is in tools/maps.release.
set -eu
cd "$(dirname "$0")/.."
tag=$(cat tools/maps.release)
base="https://github.com/Yarden-zamir/nz-south-island/releases/download/$tag"
mkdir -p site/tiles
while read -r sum file; do
  if [ -f "site/tiles/$file" ] && echo "$sum  site/tiles/$file" | sha256sum -c --status 2>/dev/null; then continue; fi
  curl -fsSL --connect-timeout 20 --retry 5 --retry-all-errors "$base/$file" -o "site/tiles/$file"
done < tools/maps.sha256
(cd site/tiles && sha256sum -c ../../tools/maps.sha256)
echo "map packs: $(wc -l < tools/maps.sha256) files"
