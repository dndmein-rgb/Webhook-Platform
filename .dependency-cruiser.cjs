/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Circular imports hide layering mistakes.",
      from: {},
      to: { circular: true },
    },
    {
      name: "domain-is-pure",
      severity: "error",
      comment: "packages/domain imports nothing from this repo (no I/O, no other packages).",
      from: { path: "^packages/domain/src" },
      to: { path: "^(apps|packages)/", pathNot: "^packages/domain/" },
    },
    {
      name: "packages-not-to-apps",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "no-cross-app-imports",
      severity: "error",
      comment: "Apps never import from other apps.",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/", pathNot: "^apps/$1/" },
    },
    {
      name: "routes-not-to-repository",
      severity: "error",
      comment: "routes -> service -> repository; never skip a layer.",
      from: { path: "\\.routes\\.ts$" },
      to: { path: "\\.repository\\.ts$" },
    },
    {
      name: "routes-not-to-db",
      severity: "error",
      comment: "Routes never touch Prisma.",
      from: { path: "\\.routes\\.ts$" },
      to: { path: "(^packages/db/|/node_modules/@prisma/)" },
    },
    {
      name: "service-not-to-routes",
      severity: "error",
      from: { path: "\\.service\\.ts$" },
      to: { path: "\\.routes\\.ts$" },
    },
    {
      name: "service-not-to-express",
      severity: "error",
      comment: "Services never touch req/res.",
      from: { path: "\\.service\\.ts$" },
      to: { path: "/node_modules/(@types/)?express/" },
    },
    {
      name: "repository-not-upward",
      severity: "error",
      from: { path: "\\.repository\\.ts$" },
      to: { path: "\\.(service|routes)\\.ts$" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(dist|coverage|\\.turbo)/" },
    tsPreCompilationDeps: true,
    skipAnalysisNotInRules: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "node", "default"],
      extensions: [".ts", ".js", ".mjs", ".cjs", ".json"],
    },
  },
};
