# Shelby File Vault

A Next.js file vault using Shelby's S3-compatible beta storage, Neon PostgreSQL for file metadata, and Aptos wallet sign-in to isolate each user's files.

## Architecture

- **Storage:** Shelby S3 Beta. The browser uploads directly to S3 using short-lived presigned URLs.
- **Metadata:** Neon PostgreSQL. File records are always queried using the authenticated wallet address.
- **Authentication:** Sign in with Aptos (SIWA). The server verifies the wallet signature and issues an HttpOnly, Secure-in-production session cookie.
- **Authorization:** Every list, download, and delete endpoint derives the owner from the verified session. A client-supplied wallet address is never used as authorization.
- **Limits:** 50 MB per file; presigned upload URLs expire after 10 minutes; download URLs expire after 5 minutes.

## Required environment variables

Set these in Vercel Project Settings → Environment Variables (and in `.env.local` for local development):

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `AUTH_SECRET` | Random secret, at least 32 characters |
| `SHELBY_S3_ENDPOINT` | `https://s3.beta.shelby.xyz` |
| `SHELBY_S3_REGION` | `default` |
| `SHELBY_S3_BUCKET` | Your Shelby bucket name |
| `SHELBY_S3_ACCESS_KEY_ID` | Shelby S3 access key ID |
| `SHELBY_S3_SECRET_ACCESS_KEY` | Shelby S3 secret key |

Never prefix storage credentials or database secrets with `NEXT_PUBLIC_`. Never commit real credentials.

Generate `AUTH_SECRET` with `openssl rand -base64 32`.

## Shelby bucket CORS

The browser sends file bytes directly to the S3 endpoint. Configure the bucket's CORS policy to allow your deployed app origin (and localhost for development), `PUT`, and the `Content-Type` request header. Do not use a wildcard origin for a production private vault. If the Shelby beta console exposes a CORS configuration, use the exact Vercel production domain and your preview domain as needed.

## Neon database

Create a Neon project and copy its pooled PostgreSQL connection string into `DATABASE_URL`. The application creates the `vault_files` table and index automatically on the first API request; no manual SQL migration is required.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Fill in every value in `.env.local` before using the API. The first successful API request initializes the database schema.

## Deployment checklist

1. Add all seven environment variables to Vercel for Production and Preview as appropriate.
2. Configure Shelby bucket CORS for the deployed origin.
3. Redeploy after setting environment variables.
4. Connect an Aptos wallet. Petra supports the SIWA sign-in flow; the user must press **Verify** after connecting.
5. Upload a small test file, download it, then test delete.
6. Test with a second wallet and confirm it cannot see or access the first wallet's files.

## Important behavior

- The selected expiration date is stored as metadata/reminder only. It does **not** automatically delete an S3 object. Configure a Shelby lifecycle rule or implement a scheduled cleanup worker if automatic deletion is required.
- Old ShelbyNet blobs are not migrated by this app. ShelbyNet has been retired; upload files again to the new bucket.
- The app does not expose S3 credentials to the browser. Only presigned URLs are returned for the specific object and operation.
