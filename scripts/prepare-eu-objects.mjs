// Wrangler runs this after the pin's normal capnweb validation, before bundling.
// Patch a separate build directory: neither tracked upstream files nor the ordinary
// local-dev build are modified. A new pin requires reviewing every allocation path.
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const reviewedPin = "bda4de88e4c5834611ed3b8f3eef478cde244022";
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const workerDir = process.cwd();
const worker = basename(workerDir);
if (!["workshop-backend", "gatekeeper-context", "gatekeeper-scheduler"].includes(worker) ||
    resolve(root, "cloudflare-os", "packages", worker) !== workerDir) {
  throw new Error("Run the EU object build only from its upstream Worker package.");
}
const pin = execFileSync("git", ["rev-parse", "HEAD"], { cwd: workerDir, encoding: "utf8" }).trim();
if (pin !== reviewedPin) throw new Error(`Review EU object routing before deploying a new core pin (${pin}).`);

const builds = join(workerDir, ".wrangler");
const output = join(builds, "eu-objects");
const next = mkdtempSync(join(builds, "eu-objects-build-"));
try {
  cpSync(join(builds, "validate", "src"), join(next, "src"), { recursive: true, dereference: true });
  copyFileSync(join(root, "scripts", "eu-objects", "require-eu-object.ts"), join(next, "src", "require-eu-object.ts"));
  execFileSync("git", ["apply", "--whitespace=error", join(root, "scripts", "eu-objects", `${worker}.patch`)], {
    cwd: next,
    env: { ...process.env, GIT_CEILING_DIRECTORIES: builds },
    stdio: "inherit",
  });
  rmSync(output, { recursive: true, force: true });
  renameSync(next, output);
} finally {
  rmSync(next, { recursive: true, force: true });
}
