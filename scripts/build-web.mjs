import { cp, mkdir, rm } from "node:fs/promises";
import { build as bundle } from "esbuild";

const output = "www";
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp("public", output, { recursive: true });
await bundle({
  entryPoints: ["scripts/supabase-bridge.js"],
  bundle: true,
  platform: "browser",
  format: "iife",
  outfile: output + "/supabase-bundle.js",
  sourcemap: false,
  minify: true
});
console.log("Web assets built in " + output + "/");
