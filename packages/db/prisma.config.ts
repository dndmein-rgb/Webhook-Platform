import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

config({ path: "../../.env" }); // no-op when the file is absent (CI passes env directly)

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: env("DATABASE_URL") },
});
