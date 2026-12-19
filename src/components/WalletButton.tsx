"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { serializeSignInOutput } from "@aptos-labs/siwa";

function shorten(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export default function WalletButton() {
  const { account, connected, connect, disconnect, wallets, wallet, signIn } = useWallet();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const walletAddress = account?.address.toString().toLowerCase();
  const supportedWallets = wallets.filter((item) => !["Continue with Google", "Continue with Apple"].includes(item.name));

  useEffect(() => {
    if (!connected || !walletAddress) {
      setAuthenticated(false);
      return;
    }
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setAuthenticated(Boolean(data.authenticated && data.address === walletAddress)))
      .catch(() => setAuthenticated(false));
  }, [connected, walletAddress]);

  async function signIntoVault() {
    if (!wallet || !account) return;
    setBusy(true);
    setError("");
    try {
      const inputResponse = await fetch("/api/auth/siwa", { cache: "no-store" });
      const input = await inputResponse.json();
      if (!inputResponse.ok) throw new Error(input.error || "Could not start wallet sign-in.");
      const output = await signIn({ walletName: wallet.name, input });
      if (!output) throw new Error("This wallet did not return a sign-in signature. Try Petra.");
      const verifyResponse = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ output: serializeSignInOutput(output) }),
      });
      const result = await verifyResponse.json();
      if (!verifyResponse.ok) throw new Error(result.error || "Wallet verification failed.");
      setAuthenticated(true);
      window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Wallet sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnectWallet() {
    await fetch("/api/auth/logout", { method: "POST" });
    await disconnect();
    setAuthenticated(false);
    window.location.reload();
  }

  async function connectWallet(name: string) {
    try {
      setError("");
      await connect(name);
      setOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to connect wallet.");
    }
  }

  if (connected && account) {
    const address = account.address.toString();
    return (
      <div className="wallet-menu">
        {authenticated ? (
          <button className="wallet-button connected" onClick={() => void disconnectWallet()}>
            <span className="wallet-dot" />{shorten(address)}<small>Sign out</small>
          </button>
        ) : (
          <button className="wallet-button connected" onClick={() => void signIntoVault()} disabled={busy}>
            {busy ? "Signing in…" : `Verify ${shorten(address)}`}
          </button>
        )}
        {error ? <p className="wallet-error">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="wallet-menu">
      <button className="wallet-button" onClick={() => setOpen((value) => !value)}>Connect wallet</button>
      {open ? (
        <div className="wallet-popover">
          <strong>Select an Aptos wallet</strong>
          {supportedWallets.length ? supportedWallets.map((item) => (
            <button key={item.name} onClick={() => void connectWallet(item.name)}>
              <span className="wallet-avatar" aria-hidden="true">{item.icon ? <img src={item.icon} alt="" /> : item.name.slice(0, 1)}</span>
              <span className="wallet-name">{item.name}</span><small>{item.readyState}</small>
            </button>
          )) : <p>Install Petra or another supported Aptos wallet, then refresh.</p>}
          {error ? <p className="wallet-error">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
