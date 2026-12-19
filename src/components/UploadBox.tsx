"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { formatBytes } from "@/lib/format";
import type { StoredFile } from "@/types/file";

type Props = { onUploaded: (file: StoredFile) => void };
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function UploadBox({ onUploaded }: Props) {
  const { connected, account } = useWallet();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [expirationDays, setExpirationDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function addFiles(incoming: File[]) {
    const valid = incoming.filter((file) => file.size > 0 && file.size <= MAX_FILE_SIZE);
    if (valid.length !== incoming.length) setError("Files must be between 1 byte and 50 MB.");
    setFiles((current) => [...current, ...valid]);
  }
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  }
  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    addFiles(Array.from(event.dataTransfer.files));
  }

  async function upload() {
    if (!files.length || busy) return;
    setError("");
    setSuccess("");
    if (!connected || !account) {
      setError("Connect and verify your Aptos wallet before uploading.");
      return;
    }
    setBusy(true);
    try {
      for (const file of files) {
        const expiresAt = new Date(Date.now() + expirationDays * 86400000).toISOString();
        const initResponse = await fetch("/api/files/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: file.name, size: file.size, type: file.type || "application/octet-stream", expiresAt }),
        });
        const init = await initResponse.json();
        if (!initResponse.ok) throw new Error(init.error || "Could not prepare upload.");
        const putResponse = await fetch(init.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!putResponse.ok) throw new Error(`S3 upload failed for ${file.name} (${putResponse.status}). Check the bucket CORS configuration.`);
        const completeResponse = await fetch("/api/files/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: init.id }),
        });
        const complete = await completeResponse.json();
        if (!completeResponse.ok) throw new Error(complete.error || "Could not verify uploaded file.");
        onUploaded({
          id: init.id, name: file.name, size: file.size,
          type: file.type || "application/octet-stream",
          uploadedAt: new Date().toISOString(), expiresAt,
          blobName: init.objectKey, ownerAddress: account.address.toString().toLowerCase(),
          provider: "shelby-s3",
        });
      }
      setSuccess(`${files.length} file(s) uploaded to Shelby S3 successfully.`);
      setFiles([]);
      if (inputRef.current) inputRef.current.value = "";
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel upload-panel" aria-labelledby="upload-title">
      <div className="section-heading">
        <div><span className="eyebrow">New upload</span><h2 id="upload-title">Store something worth keeping.</h2></div>
        <span className="secure-pill"><span className="pulse" />{connected ? "Wallet connected" : "Wallet required"}</span>
      </div>
      <div className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={handleDrop} onClick={() => inputRef.current?.click()} role="button" tabIndex={0}>
        <input ref={inputRef} type="file" onChange={handleChange} hidden multiple />
        <div className="upload-icon" aria-hidden="true">↑</div>
        <strong>Drop your files here</strong><p>or click to browse · multiple files · max 50 MB each</p>
      </div>
      {files.length > 0 ? <>
        <div className="selected-files-heading"><strong>{files.length} selected</strong><button className="add-more-button" type="button" onClick={() => inputRef.current?.click()}>+ Add more</button></div>
        <div className="selected-files-list">{files.map((file, index) => (
          <div className="selected-file" key={`${file.name}-${index}-${file.size}`}>
            <div className="file-mark">FILE</div><div className="selected-details"><strong>{file.name}</strong><span>{formatBytes(file.size)}</span></div>
            <button className="icon-button" type="button" onClick={() => setFiles((current) => current.filter((_, i) => i !== index))} aria-label={`Remove ${file.name}`}>×</button>
          </div>
        ))}</div>
        <fieldset className="expiration-picker" disabled={busy}><legend>Expiration reminder</legend><div className="expiration-options">
          {[7, 30, 90, 365].map((days) => <button key={days} type="button" className={expirationDays === days ? "selected" : ""} onClick={() => setExpirationDays(days)}>{days}d</button>)}
        </div><p>Reminder metadata only. Configure a lifecycle rule separately if you want S3 to delete expired objects automatically.</p></fieldset>
      </> : null}
      {error ? <div className="error-message"><strong>Upload failed</strong><p>{error}</p></div> : null}
      {success ? <div className="success-message">{success}</div> : null}
      <button className="primary-button" type="button" onClick={() => void upload()} disabled={!files.length || busy}>{busy ? "Uploading to Shelby S3…" : `Upload ${files.length ? files.length + " file(s)" : "files"}`}</button>
      <p className="privacy-note">Wallet signature verifies ownership. S3 credentials remain on the server.</p>
    </section>
  );
}
