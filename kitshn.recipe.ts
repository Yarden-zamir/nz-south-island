import { defineApp, site } from "kitshn";

// kitshn serves the built `site` folder as a static site on place-edge, at nz-south-island.<zone>.
// The build fetches the offline map packs from the GitHub release named in tools/maps.release.
// Everyone can read it: the Room "Everyone" gives `view`.
export default defineApp(
  site({
    build: "sh tools/kitshn-build.sh",
    output: "site",
    hostname: true,
  }),
);
