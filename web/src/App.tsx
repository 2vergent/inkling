import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnswerPanel } from "./AnswerPanel";
import { BrainView } from "./BrainView";
import { type Change, ConceptCard } from "./ConceptCard";
import { ConceptSearch } from "./ConceptSearch";
import {
  type Catalogue,
  type Concept,
  type ConceptRef,
  conceptKey,
  depthName,
  type Focus,
  loadCatalogue,
  MODELS,
  type ModelId,
} from "./catalogue";
import { Dock } from "./Dock";
import { FailureNote } from "./FailureNote";
import { NowPanel } from "./NowPanel";
import { piecesSeen } from "./pieces";
import { Reality } from "./Reality";
import { SidePanel } from "./SidePanel";
import type { BrainScene } from "./scene/BrainScene";
import { Trail } from "./Trail";
import type { Leaning } from "./think";
import { WORD_STAGE } from "./timeline";
import { type Failure, useRuns } from "./useRuns";
import { answerWords, mainConcepts, runningThemes } from "./wholeAnswer";

const NO_LEANINGS: Leaning[] = [];

const levelUp = (focus: Focus | null): Focus | null =>
  focus?.concept ? { region: focus.region, concept: null } : null;

export function App() {
  const [model, setModel] = useState<ModelId>("270m");
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const latestQuestion = useRef(0);
  /** The model whose concept map is loading, while the visitor switches to it. */
  const [switchingTo, setSwitchingTo] = useState<ModelId | null>(null);
  const [loadFailure, setLoadFailure] = useState<Failure | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [hovered, setHovered] = useState<ConceptRef | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [showCuts, setShowCuts] = useState(false);
  const scene = useRef<BrainScene>(null);
  const dock = useRef<HTMLElement>(null);

  // Runs every animation frame, so it skips React and moves the scene and timeline directly.
  const showProgress = useCallback((progress: number) => {
    scene.current?.setProgress(progress);
    dock.current?.style.setProperty("--progress", String(progress));
  }, []);
  const question = useRuns(showProgress);
  const { asked, runs, active, reached, failure, playback, ask, change, inspectWord } = question;
  const { setPlaying } = playback;
  const run = runs[active];
  const frame = run?.frames[playback.frame];
  const opened = focus?.concept ?? null;

  // Words not played yet stay out, so the answer isn't given away.
  const landing = playback.frame === reached && playback.stage < WORD_STAGE;
  const landed = landing ? reached : reached + 1;
  const answer = useMemo(() => {
    const frames = run?.frames.slice(0, landed) ?? [];
    const concepts = mainConcepts(frames);
    return {
      words: answerWords(frames),
      concepts: concepts.map(({ concept }) => concept),
      themes: runningThemes(concepts),
    };
  }, [run?.frames, landed]);
  const overview = playback.overview && answer.words.length > 0;
  // The question glows only while its answer word is on show, as in the side panel.
  const leanedOn = frame && !overview && playback.stage >= WORD_STAGE ? frame.leaned_on : NO_LEANINGS;
  const complete = Boolean(run?.finished) && landed === run?.frames.length;
  // The hovered button may have gone with the old view, without a leave event.
  // biome-ignore lint/correctness/useExhaustiveDependencies(overview): the effect is the reset itself
  useEffect(() => setHovered(null), [overview]);

  const conceptsByKey = useMemo(
    () => new Map(catalogue?.concepts.map((concept) => [conceptKey(concept), concept])),
    [catalogue],
  );
  const open = useCallback(
    (ref: ConceptRef) => {
      const concept = conceptsByKey.get(conceptKey(ref));
      if (!concept) throw new Error(`Concept ${conceptKey(ref)} is missing from the concept map`);
      setPlaying(false);
      setHovered(null);
      setFocus({ region: concept.region, concept });
      setExpanded(true);
    },
    [conceptsByKey, setPlaying],
  );
  const openRegion = useCallback((region: number) => setFocus({ region, concept: null }), []);

  const load = useCallback(() => {
    setLoadFailure(null);
    loadCatalogue("270m").then(setCatalogue, (cause: Error) =>
      setLoadFailure({ message: cause.message, retry: load }),
    );
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFocus(levelUp);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function watchWholeMind() {
    setFocus(null);
    setExpanded(false);
  }

  /** Switches the network and the answer together, since each model has its own concepts. */
  async function askModel(question: string, wanted: ModelId) {
    const number = ++latestQuestion.current;
    setLoadFailure(null);
    // A later question replaces an earlier one's switch, so this is set on every question.
    setSwitchingTo(wanted === model ? null : wanted);
    // The old answer would keep moving behind the loading note.
    if (wanted !== model) setPlaying(false);
    try {
      const itsCatalogue = await loadCatalogue(wanted);
      // Something else was asked while this map was loading.
      if (number !== latestQuestion.current) return;
      setSwitchingTo(null);
      setHovered(null);
      watchWholeMind();
      setCatalogue(itsCatalogue);
      setModel(wanted);
      ask(question, wanted);
    } catch (cause) {
      if (number === latestQuestion.current) setSwitchingTo(null);
      setLoadFailure({ message: (cause as Error).message, retry: () => void askModel(question, wanted) });
    }
  }

  function changeConcept({ layer, index, label }: Concept, { name, level }: Change) {
    watchWholeMind();
    change(`${name}: ${label}`, { layer, index, level });
  }

  if (!catalogue) {
    return (
      <main className="loading">
        <h1>Inkling</h1>
        {loadFailure ? (
          <FailureNote failure={loadFailure} />
        ) : (
          <p className="note pulse">Mapping its concepts…</p>
        )}
      </main>
    );
  }

  return (
    <main
      className={[expanded && (opened || frame) && "sheet-open", switchingTo && "switching"]
        .filter(Boolean)
        .join(" ")}
    >
      <BrainView
        // Each model has its own network: a fresh view fades it in rather than swapping it in one frame.
        key={model}
        catalogue={catalogue}
        frame={frame}
        // An open card lists its links for the current word, so the network shows those.
        overview={overview && !opened ? answer : null}
        traced={hovered ?? opened}
        focus={focus}
        scene={scene}
        onOpen={open}
        onOpenRegion={openRegion}
      />
      {switchingTo && (
        <p className="switch-note note pulse" role="status">
          Loading the {MODELS[switchingTo].name.toLowerCase()}'s concepts…
        </p>
      )}
      <header>
        <span aria-hidden="true" className="crossing left" />
        <h1>Inkling</h1>
        <p className="note">Inside a small AI's mind</p>
        <ConceptSearch catalogue={catalogue} onOpen={open} />
        <Reality />
        <span aria-hidden="true" className="crossing right" />
      </header>
      <Trail regions={catalogue.regions} focus={focus} onFocus={setFocus} />
      <Dock
        dockRef={dock}
        question={question}
        model={model}
        failure={loadFailure ?? failure}
        leanedOn={leanedOn}
        showCuts={showCuts}
        onShowCuts={setShowCuts}
        onAsk={(question, wanted) => void askModel(question, wanted)}
        onPlay={watchWholeMind}
      />
      {(opened || frame) && (
        <SidePanel
          summary={
            opened?.label ??
            (overview
              ? `The whole answer${complete && run?.cutOff ? ", cut off at the length limit" : ""}`
              : "What lit up for this word")
          }
          heading={
            opened ? (
              <h2>Concept</h2>
            ) : answer.words.length > 0 ? (
              <fieldset className="tabs" aria-label="What the panel shows">
                <button type="button" aria-pressed={!overview} onClick={() => playback.setOverview(false)}>
                  This word
                </button>
                <button type="button" aria-pressed={overview} onClick={() => playback.setOverview(true)}>
                  Whole answer
                </button>
              </fieldset>
            ) : (
              <h2>What lit up for this word</h2>
            )
          }
          note={
            opened
              ? `${depthName(opened.layer)} · layer ${opened.layer}`
              : overview
                ? `${answer.words.length} words`
                : `${playback.frame + 1} / ${run!.frames.length}`
          }
          expanded={expanded}
          onExpand={setExpanded}
        >
          {opened ? (
            <ConceptCard
              concept={opened}
              regionName={catalogue.regions[opened.region]!}
              frame={frame}
              changeBlocked={
                asked === ""
                  ? "Ask a question first, then turn this up or down and compare the answers."
                  : model === "270m"
                    ? null
                    : "Only the small model runs live, so only its concepts can be changed."
              }
              onClose={() => setFocus(levelUp)}
              onOpen={open}
              onChange={changeConcept}
            />
          ) : overview ? (
            <AnswerPanel
              words={answer.words}
              themes={answer.themes}
              complete={complete}
              cutOff={run!.cutOff}
              onInspect={(word) => inspectWord(active, word)}
              onHover={setHovered}
              onOpen={open}
            />
          ) : (
            frame && (
              <NowPanel
                model={model}
                frame={frame}
                seen={piecesSeen(run!, playback.frame, playback.stage >= WORD_STAGE)}
                stage={playback.stage}
                onHover={setHovered}
                onOpen={open}
              />
            )
          )}
        </SidePanel>
      )}
    </main>
  );
}
