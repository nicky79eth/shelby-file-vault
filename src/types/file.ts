export type StoredFile = {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
  expiresAt?: string;
  blobName: string;
  ownerAddress: string;
  url?: string;
  provider: "shelby-s3";
};
