import { spawnSync } from "node:child_process";

const bashPath = "C:\\Program Files\\Git\\bin\\bash.exe";

const result = spawnSync(bashPath, ["scripts/verify-boundaries.sh"], {
  stdio: "inherit",
  shell: false,
});

if (result.error) {
  console.error("Failed to execute Git Bash:", result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
