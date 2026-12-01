import { ensureDbReady } from "./index";

async function main() {
  await ensureDbReady();
  console.log("Database initialized and seeded with 《我的合租室友是主播》 (v1, v2, v3).");
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to seed database:", err);
  process.exit(1);
});
