// Which release files the page needs, where they go, and whether they arrived intact. No I/O.

import { createHash } from "node:crypto";
import { join } from "node:path";

/** Where a release file belongs under `publicDir`, or null when the page does not use it. */
export function destinationOf(publicDir, assetName) {
  if (/^catalogue-[\w-]+\.json$/.test(assetName)) return join(publicDir, assetName);
  if (/^[\w-]+\.jsonl$/.test(assetName)) return join(publicDir, "recordings", assetName);
  return null;
}

export function sha256(bytes) {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

/** True when the file on disk already matches the published one, so it need not be downloaded. */
export function isUnchanged(existing, asset) {
  return existing !== null && Boolean(asset.digest) && sha256(existing) === asset.digest;
}

/** Throws when downloaded bytes differ from what GitHub says it published. */
export function checkDigest(bytes, asset) {
  if (asset.digest && sha256(bytes) !== asset.digest) {
    throw new Error(`${asset.name} does not match its published digest ${asset.digest}`);
  }
}
