import { afterEach, expect, test, vi } from "vitest";
import { type PieceFrame, type PromptPiece, think } from "./think";

const prompt = { type: "prompt", pieces: [{ role: "question", text: "Café?", id: 7 }] };
const frame = (text: string) => ({ type: "frame", phase: "answering", text, piece_id: 1, seen: 3 });
const done = (cut_off: boolean) => ({ type: "done", seconds: 1.5, cut_off });

/** The body as the network might deliver it: in chunks that ignore line and character boundaries. */
function streamOf(text: string, chunkSize: number): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(controller) {
      for (let start = 0; start < bytes.length; start += chunkSize) {
        controller.enqueue(bytes.slice(start, start + chunkSize));
      }
      controller.close();
    },
  });
}

function serve(lines: object[], { chunkSize = 1000, status = 200 } = {}) {
  const text = lines.map((line) => `${JSON.stringify(line)}\n`).join("");
  const fetch = vi.fn(async () => new Response(streamOf(text, chunkSize), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

async function play(source: Parameters<typeof think>[0]) {
  const prompts: PromptPiece[][] = [];
  const frames: PieceFrame[] = [];
  const cutOff = await think(
    source,
    (pieces) => prompts.push(pieces),
    (next) => frames.push(next),
    new AbortController().signal,
  );
  return { prompts, texts: frames.map((next) => next.text), cutOff };
}

afterEach(() => vi.unstubAllGlobals());

test("lines split across chunks, even inside a character, arrive whole and in order", async () => {
  // Three bytes at a time cuts through JSON, line breaks and the two bytes of "é".
  serve([prompt, frame("Café"), frame(" is"), frame(" French"), done(false)], { chunkSize: 3 });

  const { prompts, texts, cutOff } = await play({ recording: "/recordings/cafe-270m.jsonl" });

  expect(prompts).toEqual([prompt.pieces]);
  expect(texts).toEqual(["Café", " is", " French"]);
  expect(cutOff).toBe(false);
});

test("the answer says whether it was cut off at the length limit", async () => {
  serve([prompt, frame("on"), done(true)]);

  expect((await play({ recording: "/recordings/long-270m.jsonl" })).cutOff).toBe(true);
});

test("a stream that ends before the answer is complete is an error, not a short answer", async () => {
  serve([prompt, frame("Paris")]);

  await expect(play({ recording: "/recordings/cut-270m.jsonl" })).rejects.toThrow(
    "stopped before the answer was complete",
  );
});

test("a refused request is an error naming its status", async () => {
  serve([], { status: 503 });

  await expect(play({ prompt: "Hi", steering: null })).rejects.toThrow("status 503");
});

test("a live question posts the question and the boost to the model service", async () => {
  const fetch = serve([prompt, done(false)]);
  const steering = { layer: 9, index: 14929, level: 2 };

  await play({ prompt: "What should I do this weekend?", steering });

  expect(fetch).toHaveBeenCalledWith(
    "/api/think",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ prompt: "What should I do this weekend?", steering }),
    }),
  );
});
