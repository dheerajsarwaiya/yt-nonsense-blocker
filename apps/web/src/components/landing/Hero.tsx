import { CHROME_STORE_URL } from "./constants";
import { PillDemo } from "./PillDemo";

export function Hero() {
  return (
    <section className="nsb-hero" id="top">
      <div className="nsb-hero__glow" aria-hidden="true" />
      <div className="nsb-container nsb-hero__grid">
        <div className="nsb-hero__copy">
          <p className="nsb-eyebrow nsb-reveal">Community context for YouTube</p>
          <h1
            className="nsb-display nsb-hero__title nsb-reveal"
            style={{ animationDelay: "80ms" }}
          >
            Know what you're
            <br />
            actually watching.
          </h1>
          <p
            className="nsb-hero__sub nsb-reveal"
            style={{ animationDelay: "160ms" }}
          >
            NonsenseFlag adds community-verified context to AI slop, deepfakes,
            and misleading videos — right under the title. It informs. It never
            blocks.
          </p>
          <div
            className="nsb-hero__cta nsb-reveal"
            style={{ animationDelay: "240ms" }}
          >
            <a
              href={CHROME_STORE_URL}
              target="_blank"
              rel="noreferrer"
              className="nsb-btn nsb-btn-primary"
            >
              Add to Chrome — free
            </a>
            <a href="#how" className="nsb-btn nsb-btn-ghost">
              See how it works
            </a>
          </div>
          <p
            className="nsb-hero__trust nsb-mono nsb-reveal"
            style={{ animationDelay: "320ms" }}
          >
            upvote-only · anonymous · never breaks playback
          </p>
        </div>

        <div
          className="nsb-hero__demo nsb-reveal"
          style={{ animationDelay: "200ms" }}
        >
          <PillDemo />
        </div>
      </div>
    </section>
  );
}
