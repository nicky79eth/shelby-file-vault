import "server-only";
import { neon } from "@neondatabase/serverless";

type SqlClient = ReturnType<typeof neon>;
let client: SqlClient | undefined;
export function getSql(): SqlClient {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured.");
  client ??= neon(process.env.DATABASE_URL);
  return client;
}

let schemaReady: Promise<void> | undefined;
export function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`CREATE TABLE IF NOT EXISTS vault_files (
        id TEXT PRIMARY KEY,
        owner_address TEXT NOT NULL,
        object_key TEXT NOT NULL UNIQUE,
        file_name TEXT NOT NULL,
        content_type TEXT NOT NULL,
        size_bytes BIGINT NOT NULL,
        expires_at TIMESTAMPTZ,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS vault_files_owner_created_idx
        ON vault_files (owner_address, created_at DESC)`;
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  return schemaReady;
}
