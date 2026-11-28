import "server-only";

import { createClient } from "@tursodatabase/serverless/compat";

type TursoClient = ReturnType<typeof createClient>;

let client: TursoClient | undefined;

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for Turso database access`);
  return value;
}

// Created on first query, not at import, so a build without database env vars still succeeds.
function getClient() {
  client ??= createClient({
    url: requireEnv("TURSO_DATABASE_URL"),
    authToken: requireEnv("TURSO_AUTH_TOKEN"),
  });
  return client;
}

export const turso = {
  execute: ((...args: Parameters<TursoClient["execute"]>) => getClient().execute(...args)) as TursoClient["execute"],
};
