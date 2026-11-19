export const ROLE_NAMES = ["fanout", "delivery", "maintenance"] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

function isRoleName(value: string): value is RoleName {
  return (ROLE_NAMES as readonly string[]).includes(value);
}

/** "all" | "fanout" | "fanout,delivery" -> unique list of roles. */
export function parseRoles(input: string | undefined): RoleName[] {
  const tokens = (input ?? "all")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    throw new Error("--role must not be empty");
  }

  const roles = new Set<RoleName>();
  for (const token of tokens) {
    if (token === "all") {
      for (const name of ROLE_NAMES) roles.add(name);
      continue;
    }
    if (!isRoleName(token)) {
      throw new Error(`Unknown role "${token}". Expected: ${[...ROLE_NAMES, "all"].join(", ")}`);
    }
    roles.add(token);
  }
  return [...roles];
}
