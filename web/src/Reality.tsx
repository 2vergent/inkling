import { useRef } from "react";
import { Icon } from "./Icon";

export function Reality() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="quiet"
        aria-label="How it works"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="help" /> <span className="wide-only">How it works</span>
      </button>
      {/* Escape closes the dialog and must not also zoom the network out. */}
      <dialog ref={dialog} aria-labelledby="reality-title" onKeyDown={(event) => event.stopPropagation()}>
        <button
          type="button"
          className="icon-button close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
        <h2 id="reality-title" className="card-title">
          What's really happening?
        </h2>
        <p>
          This is a real model, Gemma 3 270M, running live and slowed down so you can follow it. It has no
          brain or cells: it is 18 layers of arithmetic that repeatedly guess the next piece of a word.
        </p>
        <p>
          It learned by guessing the next piece across a huge amount of text, with every mistake nudging its
          270 million settings slightly. More training then taught it to answer questions. It isn't learning
          from you: nothing you ask changes it.
        </p>
        <p>
          Each dot is a pattern that researchers extracted from four of those layers. Dots are grouped by what
          their labels mean, not by where they sit in the model. The model doesn't store text in them; the
          examples are passages that make a pattern fire.
        </p>
        <p>
          Lines are measured. We switch one concept off, rerun that word and see how much the other weakens.
          Thicker means a bigger effect, and red means it was holding the other back. The main concepts show
          all their links to each other. Every other active one shows only its strongest, as a hairline, until
          you open it.
        </p>
        <p>
          Question words glow by how much an answer word depended on them. We hide one question word from the
          start, replay the answer and see how much less likely the same word becomes. This leaves out the
          words the model has already written. If two question words carry the same clue, hiding just one can
          make both look unimportant.
        </p>
        <p>
          The dots are a small part of the picture. On a typical word they account for about a fifth of the
          activity in those four layers. Most of the rest is in patterns we leave out, because they fire on
          almost everything or nobody could name them well. Each word shows its own figure.
        </p>
        <p>
          Some example questions were also given to a bigger model, Gemma 3 1B, with about a billion settings
          and 26 layers. It is too heavy to run live here, so both models' answers to those questions were
          recorded and are replayed unchanged. The two models learned different patterns, so each has its own
          network: a dot in the same place doesn't mean the same thing.
        </p>
        <p>Labels were written by another AI, and some are wrong.</p>
      </dialog>
    </>
  );
}
