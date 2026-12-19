import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import { getBucket, getS3 } from "@/lib/s3";
import { ensureSchema, getSql } from "@/lib/db";
import { getSessionAddress, hasValidOrigin } from "@/lib/session";

export const runtime = "nodejs";
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!hasValidOrigin(request)) return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  const owner = await getSessionAddress(request);
  if (!owner) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const { id } = await context.params;
    await ensureSchema();
    const sql = getSql();
    const result = await sql`SELECT object_key FROM vault_files WHERE id = ${id} AND owner_address = ${owner} AND status = 'complete'`;
    const rows = Array.isArray(result) ? result as Array<{ object_key: unknown }> : [];
    const file = rows[0];
    if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
    await getS3().send(new DeleteObjectCommand({ Bucket: getBucket(), Key: String(file.object_key) }));
    await sql`DELETE FROM vault_files WHERE id = ${id} AND owner_address = ${owner}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete file failed:", error);
    return NextResponse.json({ error: "Could not delete file." }, { status: 500 });
  }
}
