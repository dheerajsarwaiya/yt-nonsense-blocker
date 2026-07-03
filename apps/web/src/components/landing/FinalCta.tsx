import { CHROME_STORE_URL } from "./constants";

export function FinalCta() {
  return (
    <section className="nsb-section nsb-final">
      <div className="nsb-final__glow" aria-hidden="true" />
      <div className="nsb-container nsb-final__inner">
        <span className="nsb-eyebrow">Add the layer</span>
        <h2 className="nsb-display nsb-final__title">
          See the context.
          <br />
          Then decide for yourself.
        </h2>
        <a
          href={CHROME_STORE_URL}
          target="_blank"
          rel="noreferrer"
          className="nsb-btn nsb-btn-primary nsb-final__cta"
        >
          Add to Chrome — free
        </a>
        <p className="nsb-mono nsb-final__note">free · open · anonymous</p>
      </div>
    </section>
  );
}
