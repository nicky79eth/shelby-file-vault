import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextRequest, NextResponse } from "next/server";
import { getBucket, getS3 } from "@/lib/s3";
import { ensureSchema, getSql } from "@/lib/db";
import { getSessionAddress, hasValidOrigin } from "@/lib/session";

export const runtime = "nodejs";
const MAX_SIZE = 50 * 1024 * 1024;

export async function POST(request: NextRequest) {
  if (!hasValidOrigin(request)) return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  const owner = await getSessionAddress(request);
  if (!owner) return NextResponse.json({ error: "Sign in with your wallet first." }, { status: 401 });
  try {
    const body = await request.json();
    const name = String(body.name || "").trim().slice(0, 180);
    const type = String(body.type || "application/octet-stream").slice(0, 160);
    const size = Number(body.size);
    if (!name || !Number.isSafeInteger(size) || size < 1 || size > MAX_SIZE) {
      return NextResponse.json({ error: "File name or size is invalid. Maximum file size is 50 MB." }, { status: 400 });
    }
    const id = randomUUID();
    const safeName = name.normalize("NFKD").replace(/[^\w.\-]+/g, "-").slice(0, 100) || "file";
    const objectKey = `users/${owner}/files/${id}-${safeName}`;
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) return NextResponse.json({ error: "Invalid expiration date." }, { status: 400 });

    await ensureSchema();
    const sql = getSql();
    await sql`INSERT INTO vault_files (id, owner_address, object_key, file_name, content_type, size_bytes, expires_at)
      VALUES (${id}, ${owner}, ${objectKey}, ${name}, ${type}, ${size}, ${expiresAt ? expiresAt.toISOString() : null})`;
    const command = new PutObjectCommand({ Bucket: getBucket(), Key: objectKey, ContentType: type });
    const uploadUrl = await getSignedUrl(getS3(), command, { expiresIn: 600 });
    return NextResponse.json({ id, uploadUrl, objectKey, headers: { "Content-Type": type } });
  } catch (error) {
    console.error("Create upload URL failed:", error);
    return NextResponse.json({ error: "Could not prepare upload. Check server configuration." }, { status: 500 });
  }
}
