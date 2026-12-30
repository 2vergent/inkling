import { percent } from "./percent";
import type { Frame } from "./think";

/** How much of what happened inside the model the dots account for. */
export function CoverageNote({ coverage: { shown, extracted } }: { coverage: Frame["coverage"] }) {
  const leftOut = Math.max(0, extracted - shown);
  return (
    <section className="coverage">
      <h3>How much of this can we see?</h3>
      <div className="shares" aria-hidden="true">
        <span className="shown" style={{ width: percent(shown) }} />
        <span className="left-out" style={{ width: percent(leftOut) }} />
      </div>
      <p>
        The dots explain <b>{percent(shown)}</b> of the activity here. Another{" "}
        <b className="left-out-share">{percent(leftOut)}</b> is in patterns too common or unclear to
        name. The rest is unexplained.
      </p>
    </section>
  );
}
