// scripts/verify-boundaries.mjs
import { spawnSync } from "node:child_process";

// Override with BASH_BIN on Windows if `bash` resolves to WSL.
const bash = process.env.BASH_BIN ?? "bash";
const result = spawnSync(bash, ["scripts/verify-boundaries.sh"], { stdio: "inherit" });

if (result.error) {
  console.error("Failed to execute bash:", result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
