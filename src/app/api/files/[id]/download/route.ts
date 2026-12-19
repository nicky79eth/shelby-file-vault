import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextRequest, NextResponse } from "next/server";
import { getBucket, getS3 } from "@/lib/s3";
import { ensureSchema, getSql } from "@/lib/db";
import { getSessionAddress } from "@/lib/session";

export const runtime = "nodejs";
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const owner = await getSessionAddress(request);
  if (!owner) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const { id } = await context.params;
    await ensureSchema();
    const sql = getSql();
    const [file] = await sql`SELECT object_key, file_name FROM vault_files
      WHERE id = ${id} AND owner_address = ${owner} AND status = 'complete'`;
    if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
    const url = await getSignedUrl(getS3(), new GetObjectCommand({
      Bucket: getBucket(), Key: String(file.object_key),
      ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(String(file.file_name))}`,
    }), { expiresIn: 300 });
    return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Create download URL failed:", error);
    return NextResponse.json({ error: "Could not prepare download." }, { status: 500 });
  }
}
