"use client";

import { useState } from "react";
import { formatBytes, shortId } from "@/lib/format";
import type { StoredFile } from "@/types/file";

type Props = { files: StoredFile[]; onRemove: (id: string) => void; syncing?: boolean; syncError?: string };
function FileIcon({ type }: { type: string }) {
  const label = type.startsWith("image/") ? "IMG" : type.includes("pdf") ? "PDF" : type.startsWith("video/") ? "VID" : "FILE";
  return <div className="file-icon">{label}</div>;
}
export default function FileList({ files, onRemove, syncing = false, syncError }: Props) {
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");
  const filtered = files.filter((file) => file.name.toLowerCase().includes(query.toLowerCase()) || file.blobName.toLowerCase().includes(query.toLowerCase()));

  async function download(file: StoredFile) {
    setBusyId(file.id);
    try {
      const response = await fetch(`/api/files/${encodeURIComponent(file.id)}/download`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Download failed.");
      window.location.assign(data.url);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Download failed.");
    } finally {
      setBusyId("");
    }
  }
  async function remove(file: StoredFile) {
    if (!window.confirm(`Delete ${file.name} from Shelby S3 permanently?`)) return;
    setBusyId(file.id);
    try {
      const response = await fetch(`/api/files/${encodeURIComponent(file.id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Delete failed.");
      onRemove(file.id);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Delete failed.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="panel files-panel" aria-labelledby="files-title">
      <div className="section-heading"><div><span className="eyebrow">Your collection</span><h2 id="files-title">My files</h2></div>
        <div className="collection-status">{syncing ? <span className="sync-pill"><span className="spinner" /> Loading</span> : null}<span className="file-count">{files.length} {files.length === 1 ? "file" : "files"}</span></div>
      </div>
      {syncError ? <p className="sync-warning">{syncError}</p> : null}
      {files.length > 0 ? <div className="file-search"><span className="search-icon">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search files…" aria-label="Search files" /></div> : null}
      {files.length === 0 ? <div className="empty-state"><div className="empty-orbit">◇</div><strong>Your vault is waiting.</strong><p>Sign in with your Aptos wallet and upload your first file to Shelby S3 Beta.</p></div>
        : filtered.length === 0 ? <div className="no-results"><strong>No matching files.</strong><p>Try another file name.</p></div>
        : <div className="file-list">{filtered.map((file) => <article className="file-row" key={file.id}>
          <FileIcon type={file.type} /><div className="file-info"><div className="name-line"><strong title={file.name}>{file.name}</strong><span className="provider-badge shelby">S3</span></div>
            <span>{formatBytes(file.size)} · {new Date(file.uploadedAt).toLocaleDateString()}</span>
            <span className="file-owner" title={file.ownerAddress}>Owner {file.ownerAddress.slice(0, 6)}…{file.ownerAddress.slice(-4)}{file.expiresAt ? ` · Reminder ${new Date(file.expiresAt).toLocaleDateString()}` : ""}</span>
            <code title={file.blobName}>{shortId(file.blobName)}</code>
          </div>
          <div className="file-actions"><button className="small-button" disabled={busyId === file.id} onClick={() => void download(file)}>{busyId === file.id ? "Working…" : "Download"}</button>
            <button className="icon-button danger" disabled={busyId === file.id} onClick={() => void remove(file)} aria-label={`Delete ${file.name}`}>×</button></div>
        </article>)}</div>}
    </section>
  );
}
