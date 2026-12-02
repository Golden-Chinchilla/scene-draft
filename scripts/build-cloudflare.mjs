import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const staging = mkdtempSync(path.join(tmpdir(), "scene-draft-cloudflare-"));
const buildFiles = [
  "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml",
  "next.config.ts", "postcss.config.mjs", "tsconfig.json", "eslint.config.mjs",
  "open-next.config.ts", "wrangler.jsonc", "cloudflare-worker.js",
  "src", "public",
];

function run(args, env = process.env) {
  execFileSync("pnpm", args, { cwd: staging, env, stdio: "inherit" });
}

try {
  // OpenNext bundles .env files. Build from a copy containing only app sources.
  for (const file of buildFiles) {
    cpSync(path.join(root, file), path.join(staging, file), { recursive: true });
  }

  run(["install", "--frozen-lockfile"]);
  run(["exec", "opennextjs-cloudflare", "build"], {
    ...process.env,
    SCENEDRAFT_CLOUDFLARE: "1",
  });

  const output = path.join(root, ".open-next");
  rmSync(output, { recursive: true, force: true });
  cpSync(path.join(staging, ".open-next"), output, { recursive: true });
} finally {
  rmSync(staging, { recursive: true, force: true });
}
