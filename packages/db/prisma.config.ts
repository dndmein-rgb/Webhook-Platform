import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: "../../.env" }); // no-op when the file is absent

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // generate does not connect, so a placeholder is safe when DATABASE_URL is unset.
    url:
      process.env.DATABASE_URL ?? "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  },
});
