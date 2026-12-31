// Downloads the page's data (catalogues and recorded answers) from a GitHub Release into web/public.
// Usage: npm run fetch-data. Set GITHUB_TOKEN to avoid the API's limit of 60 requests an hour.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkDigest, destinationOf, isUnchanged } from "./pageData.mjs";

const REPOSITORY = "2vergent/inkling";
// Bump when recordings or catalogues change shape, and publish a release with that tag (docs/data-pipeline.md).
const DATA_RELEASE = "data-v1";

const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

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
  if (isUnchanged(await readIfPresent(destination), asset)) return "unchanged";

  const response = await fetch(asset.browser_download_url);
  if (!response.ok) throw new Error(`Downloading ${asset.name} failed with status ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  checkDigest(bytes, asset);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return "downloaded";
}

const release = await getRelease();
const wanted = release.assets
  .map((asset) => ({ asset, destination: destinationOf(PUBLIC_DIR, asset.name) }))
  .filter(({ destination }) => destination !== null);
if (wanted.length === 0) throw new Error(`Release ${DATA_RELEASE} has no catalogue or recording files`);

for (const { asset, destination } of wanted) {
  console.log(`${await fetchAsset(asset, destination)}: ${asset.name}`);
}
