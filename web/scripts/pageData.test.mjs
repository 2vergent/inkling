import { join } from "node:path";
import { expect, test } from "vitest";
import { checkDigest, destinationOf, isUnchanged, sha256 } from "./pageData.mjs";

const bytes = Buffer.from('{"type":"done"}\n');
const asset = { name: "capital-of-france-270m.jsonl", digest: sha256(bytes) };

test("catalogues go beside the page and recordings in their own folder; anything else is skipped", () => {
  expect(destinationOf("public", "catalogue-270m.json")).toBe(join("public", "catalogue-270m.json"));
  expect(destinationOf("public", "romeo-and-juliet-1b.jsonl")).toBe(
    join("public", "recordings", "romeo-and-juliet-1b.jsonl"),
  );
  expect(destinationOf("public", "examples.sqlite")).toBeNull();
  expect(destinationOf("public", "../escape.jsonl")).toBeNull();
});

test("a file already on disk is kept only when it matches the published digest", () => {
  expect(isUnchanged(bytes, asset)).toBe(true);
  expect(isUnchanged(Buffer.from("older recording\n"), asset)).toBe(false);
  expect(isUnchanged(null, asset)).toBe(false);
  // Without a digest there is no way to tell, so it is downloaded again.
  expect(isUnchanged(bytes, { ...asset, digest: undefined })).toBe(false);
});

test("a download that differs from the published digest is refused by name", () => {
  expect(() => checkDigest(bytes, asset)).not.toThrow();
  expect(() => checkDigest(Buffer.from("tampered\n"), asset)).toThrow(
    "capital-of-france-270m.jsonl does not match its published digest",
  );
});
