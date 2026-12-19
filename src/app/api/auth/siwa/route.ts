import { generateNonce, type AptosSignInInput } from "@aptos-labs/siwa";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
const INPUT_COOKIE = "vault_siwa_input";

export async function GET(request: NextRequest) {
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  if (origin && origin !== requestOrigin) return NextResponse.json({ error: "Invalid origin." }, { status: 403 });

  const input = {
    domain: new URL(request.url).host,
    uri: requestOrigin,
    statement: "Sign in to Shelby File Vault. This signature does not submit a blockchain transaction.",
    nonce: generateNonce(),
  } satisfies AptosSignInInput;

  const response = NextResponse.json(input);
  response.cookies.set(INPUT_COOKIE, JSON.stringify(input), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 300,
  });
  return response;
}
