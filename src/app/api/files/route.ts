import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getSql } from "@/lib/db";
import { getSessionAddress } from "@/lib/session";

export const runtime = "nodejs";

type VaultFileRow = {
  id: unknown;
  file_name: unknown;
  content_type: unknown;
  size_bytes: unknown;
  object_key: unknown;
  expires_at: unknown;
  created_at: unknown;
};

export async function GET(request: NextRequest) {
  const owner = await getSessionAddress(request);
  if (!owner) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    await ensureSchema();
    const sql = getSql();
    const result = await sql`SELECT id, file_name, content_type, size_bytes, object_key, expires_at, created_at
      FROM vault_files WHERE owner_address = ${owner} AND status = 'complete'
      ORDER BY created_at DESC LIMIT 200`;
    const rows = Array.isArray(result) ? result as VaultFileRow[] : [];

    return NextResponse.json({ files: rows.map((row: VaultFileRow) => ({
      id: String(row.id), name: String(row.file_name), type: String(row.content_type),
      size: Number(row.size_bytes), blobName: String(row.object_key), ownerAddress: owner,
      uploadedAt: new Date(String(row.created_at)).toISOString(),
      expiresAt: row.expires_at ? new Date(String(row.expires_at)).toISOString() : undefined,
      provider: "shelby-s3" as const,
    })) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("List files failed:", error);
    return NextResponse.json({ error: "Could not load files." }, { status: 500 });
  }
}
