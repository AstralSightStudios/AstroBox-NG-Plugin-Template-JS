import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { componentize } from "@bytecodealliance/componentize-js";

const root = dirname(fileURLToPath(import.meta.url));
const wit = resolve(process.env.ASTROBOX_WIT_DIR ?? join(root, "../../wit"));
const source = await readFile(join(wit, "deps/astrobox-psys-web-v5.wit"), "utf8").catch((error) => {
  if (error.code !== "ENOENT") throw error;
  throw new Error(`API v5 WIT is missing in ${wit}. Update the wit submodule or set ASTROBOX_WIT_DIR.`);
});
const packageName = source.match(/^package astrobox:psys-web-v5[^;]*;/m)?.[0];
const host = source.match(/^interface host\s*\{[\s\S]*?^\}/m)?.[0];
const backend = source.match(/^interface backend\s*\{[\s\S]*?^\}/m)?.[0];
if (!packageName || !host || !backend) throw new Error("Invalid AstroBox v5 Web WIT");

// ComponentizeJS 0.25 cannot lower async declarations. This echo backend
// completes synchronously, so expose the same interface with synchronous lifts.
const syncBackend = backend.replace(/:\s*async\s+func\b/g, ": func");
const temporary = await mkdtemp(join(tmpdir(), "astrobox-js-wit-"));
try {
  const witPath = join(temporary, "echo.wit");
  await writeFile(witPath, `${packageName}\n${host}\n${syncBackend}\nworld echo { import host; export backend; }\n`);
  const { component } = await componentize({
    sourcePath: join(root, "plugin.mjs"),
    witPath,
    worldName: "echo",
    disableFeatures: ["http", "fetch-event"],
  });
  const output = join(root, "dist");
  await mkdir(output, { recursive: true });
  await writeFile(join(output, "plugin.wasm"), component);
} finally {
  await rm(temporary, { recursive: true, force: true });
}
