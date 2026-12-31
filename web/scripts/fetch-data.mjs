// Downloads the page's data (catalogues and recorded answers) from a GitHub Release into web/public.
// Usage: npm run fetch-data. Set GITHUB_TOKEN to avoid the API's limit of 60 requests an hour.

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY = "2vergent/inkling";
// Bump when recordings or catalogues change shape, and publish a release with that tag (docs/data-pipeline.md).
const DATA_RELEASE = "data-v1";

const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

function destinationOf(assetName) {
  if (/^catalogue-[\w-]+\.json$/.test(assetName)) return join(PUBLIC_DIR, assetName);
  if (/^[\w-]+\.jsonl$/.test(assetName)) return join(PUBLIC_DIR, "recordings", assetName);
  return null;
}

function sha256(bytes) {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

async function readIfPresent(path) {
  try {
    return await readFile(path);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw new Error(`Reading ${path} failed`, { cause: error });
  }
}

async function getRelease() {
  const headers = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const url = `https://api.github.com/repos/${REPOSITORY}/releases/tags/${DATA_RELEASE}`;
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(
      `Looking up release ${DATA_RELEASE} of ${REPOSITORY} failed with status ${response.status}` +
        " (docs/data-pipeline.md says how to publish one)",
    );
  }
  return response.json();
}

async function fetchAsset(asset, destination) {
  const existing = await readIfPresent(destination);
  if (existing && asset.digest && sha256(existing) === asset.digest) return "unchanged";

  const response = await fetch(asset.browser_download_url);
  if (!response.ok) throw new Error(`Downloading ${asset.name} failed with status ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (asset.digest && sha256(bytes) !== asset.digest) {
    throw new Error(`${asset.name} does not match its published digest ${asset.digest}`);
  }
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return "downloaded";
}

const release = await getRelease();
const wanted = release.assets
  .map((asset) => ({ asset, destination: destinationOf(asset.name) }))
  .filter(({ destination }) => destination !== null);
if (wanted.length === 0) throw new Error(`Release ${DATA_RELEASE} has no catalogue or recording files`);

for (const { asset, destination } of wanted) {
  console.log(`${await fetchAsset(asset, destination)}: ${asset.name}`);
}
