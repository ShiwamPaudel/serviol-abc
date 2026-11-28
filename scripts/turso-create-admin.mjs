import { randomBytes, scryptSync } from "node:crypto";
import { createClient } from "@tursodatabase/serverless/compat";
import { loadLocalEnv, requireEnv } from "./turso-env.mjs";

loadLocalEnv();

const client = createClient({
  url: requireEnv("TURSO_DATABASE_URL"),
  authToken: requireEnv("TURSO_AUTH_TOKEN"),
});

const email = (process.env.ADMIN_EMAIL || "admin@abc.local").toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";
const name = process.env.ADMIN_NAME || "ABC Admin";

if (password.length < 8) {
  console.error("Set ADMIN_PASSWORD (8+ characters), e.g. ADMIN_PASSWORD=... npm run db:create-admin");
  process.exit(1);
}

// Same format as src/lib/password.ts: scrypt$<salt>$<hash>
const salt = randomBytes(16).toString("hex");
const hash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;

await client.execute({
  sql: `
    INSERT INTO users (UserID, Name, Email, PasswordHash, Role, EngineerID, ActiveStatus)
    VALUES ('USR-ADMIN', ?, ?, ?, 'Admin', '', 'Active')
    ON CONFLICT(UserID) DO UPDATE SET
      Name = excluded.Name,
      Email = excluded.Email,
      PasswordHash = excluded.PasswordHash,
      Role = excluded.Role,
      ActiveStatus = excluded.ActiveStatus
  `,
  args: [name, email, hash],
});

console.log(`Admin ready: ${email}`);
