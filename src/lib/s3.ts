import "server-only";
import { S3Client } from "@aws-sdk/client-s3";

let client: S3Client | undefined;
export function getS3() {
  const required = ["SHELBY_S3_ENDPOINT", "SHELBY_S3_ACCESS_KEY_ID", "SHELBY_S3_SECRET_ACCESS_KEY"] as const;
  for (const key of required) if (!process.env[key]) throw new Error(`${key} is not configured.`);
  client ??= new S3Client({
    endpoint: process.env.SHELBY_S3_ENDPOINT!,
    region: process.env.SHELBY_S3_REGION || "default",
    forcePathStyle: true,
    // Avoid AWS-specific automatic checksum headers on S3-compatible beta endpoints.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: process.env.SHELBY_S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.SHELBY_S3_SECRET_ACCESS_KEY!,
    },
  });
  return client;
}
export function getBucket() {
  if (!process.env.SHELBY_S3_BUCKET) throw new Error("SHELBY_S3_BUCKET is not configured.");
  return process.env.SHELBY_S3_BUCKET;
}
