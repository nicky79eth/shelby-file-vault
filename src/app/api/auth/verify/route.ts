import {
  deserializeSignInOutput,
  verifySignInMessage,
  verifySignInSignature,
  type AptosSignInInput,
} from "@aptos-labs/siwa";
import { NextRequest, NextResponse } from "next/server";
import { createSession, SESSION_COOKIE } from "@/lib/session";

export const runtime = "nodejs";
const INPUT_COOKIE = "vault_siwa_input";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }

  const savedInput = request.cookies.get(INPUT_COOKIE)?.value;
  if (!savedInput) return NextResponse.json({ error: "Sign-in request expired. Try again." }, { status: 400 });

  try {
    const body = await request.json();
    const output = await deserializeSignInOutput(body.output);
    const signatureResult = await verifySignInSignature(output);
    if (!signatureResult.valid) return NextResponse.json({ error: "Wallet signature is invalid." }, { status: 401 });

    const expected = JSON.parse(savedInput) as AptosSignInInput;
    const messageResult = await verifySignInMessage({
      input: output.input,
      expected,
      publicKey: output.publicKey,
    });
    if (!messageResult.valid) return NextResponse.json({ error: "Sign-in message does not match this session." }, { status: 401 });

    const address = String(output.input.address || "");
    if (!/^0x[0-9a-fA-F]{1,64}$/.test(address)) {
      return NextResponse.json({ error: "Wallet address is missing or invalid." }, { status: 400 });
    }

    const token = await createSession(address.toLowerCase());
    const response = NextResponse.json({ success: true, address: address.toLowerCase() });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    response.cookies.set(INPUT_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    console.error("SIWA verification failed:", error);
    return NextResponse.json({ error: "Could not verify wallet sign-in." }, { status: 400 });
  }
}
