import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@tursodatabase/serverless/compat";
import { loadLocalEnv, requireEnv } from "./turso-env.mjs";

loadLocalEnv();

const client = createClient({
  url: requireEnv("TURSO_DATABASE_URL"),
  authToken: requireEnv("TURSO_AUTH_TOKEN"),
});

const schema = readFileSync(resolve(process.cwd(), "src/lib/turso/schema.sql"), "utf8");

// Tables first, so indexes on columns added below never run against an older table.
const statements = schema
  .split(";")
  .map((statement) => statement.trim())
  .filter(Boolean);
const tableStatements = statements.filter((statement) => /^CREATE TABLE/i.test(statement));
const otherStatements = statements.filter((statement) => !/^CREATE TABLE/i.test(statement));

for (const statement of tableStatements) await client.execute(statement);

// Add any column present in schema.sql but missing from an existing table.
for (const statement of tableStatements) {
  const table = statement.match(/CREATE TABLE IF NOT EXISTS (\w+)/i)?.[1];
  if (!table) continue;
  const existing = await client.execute(`PRAGMA table_info(${table})`);
  const existingColumns = new Set(existing.rows.map((row) => String(row.name)));
  const body = statement.slice(statement.indexOf("(") + 1, statement.lastIndexOf(")"));

  for (const line of body.split("\n").map((item) => item.trim().replace(/,$/, ""))) {
    const match = line.match(/^(\w+)\s+TEXT NOT NULL DEFAULT ''$/);
    if (match && !existingColumns.has(match[1])) {
      await client.execute(`ALTER TABLE ${table} ADD COLUMN "${match[1]}" TEXT NOT NULL DEFAULT ''`);
      console.log(`Added ${table}.${match[1]}`);
    }
  }
}

for (const statement of otherStatements) await client.execute(statement);

console.log("Schema is up to date.");
