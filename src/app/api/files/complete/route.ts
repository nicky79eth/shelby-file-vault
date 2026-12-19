import { DeleteObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import { getBucket, getS3 } from "@/lib/s3";
import { ensureSchema, getSql } from "@/lib/db";
import { getSessionAddress, hasValidOrigin } from "@/lib/session";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  if (!hasValidOrigin(request)) return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  const owner = await getSessionAddress(request);
  if (!owner) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const { id } = await request.json();
    if (typeof id !== "string") return NextResponse.json({ error: "Invalid file id." }, { status: 400 });
    await ensureSchema();
    const sql = getSql();
    const [file] = await sql`SELECT object_key, size_bytes FROM vault_files WHERE id = ${id} AND owner_address = ${owner} AND status = 'pending'`;
    if (!file) return NextResponse.json({ error: "Upload record not found." }, { status: 404 });
    const head = await getS3().send(new HeadObjectCommand({ Bucket: getBucket(), Key: String(file.object_key) }));
    if (Number(head.ContentLength) !== Number(file.size_bytes)) {
      await getS3().send(new DeleteObjectCommand({ Bucket: getBucket(), Key: String(file.object_key) }));
      await sql`DELETE FROM vault_files WHERE id = ${id} AND owner_address = ${owner}`;
      return NextResponse.json({ error: "Uploaded file size does not match; the object was removed." }, { status: 400 });
    }
    await sql`UPDATE vault_files SET status = 'complete' WHERE id = ${id} AND owner_address = ${owner}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Upload completion failed:", error);
    return NextResponse.json({ error: "Could not verify uploaded file." }, { status: 500 });
  }
}
