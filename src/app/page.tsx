"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import FileList from "@/components/FileList";
import UploadBox from "@/components/UploadBox";
import WalletButton from "@/components/WalletButton";
import type { StoredFile } from "@/types/file";

export default function Home() {
  const { connected, account, isLoading } = useWallet();
  const walletAddress = account?.address.toString().toLowerCase();
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const loadVault = useCallback(async () => {
    setReady(false);
    if (isLoading) return;
    try {
      const sessionResponse = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await sessionResponse.json();
      const ownsSession = Boolean(session.authenticated && connected && walletAddress && session.address === walletAddress);
      setAuthenticated(ownsSession);
      if (!ownsSession) {
        if (session.authenticated) await fetch("/api/auth/logout", { method: "POST" });
        setFiles([]);
        setError(undefined);
        return;
      }
      const response = await fetch("/api/files", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your files.");
      setFiles(data.files as StoredFile[]);
      setError(undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load your vault.");
    } finally {
      setReady(true);
    }
  }, [connected, walletAddress, isLoading]);

  useEffect(() => { void loadVault(); }, [loadVault]);

  function addFile(file: StoredFile) {
    setFiles((current) => [file, ...current]);
  }
  function removeFile(id: string) {
    setFiles((current) => current.filter((file) => file.id !== id));
  }

  return (
    <main>
      <nav className="nav-shell">
        <a className="brand" href="#" aria-label="Shelby File Vault home"><span className="brand-glyph" aria-hidden="true" /><span>Shelby File <b>Vault</b></span></a>
        <div className="nav-right"><span className="network-chip"><span /> Shelby S3 Beta</span><WalletButton /></div>
      </nav>
      <div className="page-shell">
        <header className="hero">
          <div className="hero-copy"><span className="hero-label">PRIVATE OBJECT STORAGE</span><h1>Your files.<br /><em>Yours to control.</em></h1>
            <p>Store, manage, and retrieve your files through Shelby&apos;s S3-compatible storage. Wallet-based access keeps each vault private to its owner.</p></div>
          <div className="hero-visual" aria-hidden="true"><div className="orb orb-one" /><div className="orb orb-two" /><div className="vault-core"><span>◇</span><small>VAULT</small></div></div>
        </header>
        <div className="stats-strip"><div><span>Storage</span><strong>Shelby S3 Beta</strong></div><div><span>Ownership</span><strong>Wallet authenticated</strong></div><div><span>Metadata</span><strong>Neon PostgreSQL</strong></div></div>
        <div className="content-grid">
          <UploadBox onUploaded={addFile} />
          {ready ? authenticated ? <FileList files={files} onRemove={removeFile} syncError={error} /> :
            <section className="panel files-panel empty-state"><strong>{connected ? "Verify your wallet to open your vault." : "Connect your Aptos wallet to continue."}</strong><p>After connecting, press Verify in the top-right corner. Petra supports the Aptos sign-in flow.</p>{error ? <p>{error}</p> : null}</section>
            : <section className="panel loading">Opening your vault…</section>}
        </div>
      </div>
      <footer className="site-footer"><div><strong>Shelby File Vault</strong><span>Built on Shelby S3 Beta · Neon · Aptos</span></div>
        <nav aria-label="Project links"><a href="https://github.com/nicky79eth/shelby-file-vault" target="_blank" rel="noreferrer">GitHub ↗</a><a href="https://docs.shelby.xyz" target="_blank" rel="noreferrer">Shelby Docs ↗</a><a href="https://neon.com/docs" target="_blank" rel="noreferrer">Neon Docs ↗</a></nav>
        <p>Beta storage is subject to Shelby&apos;s beta availability and data-retention terms. Expiration dates in this app are reminders, not automatic deletion.</p>
      </footer>
    </main>
  );
}
