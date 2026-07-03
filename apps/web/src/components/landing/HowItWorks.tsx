const STEPS = [
  {
    n: "01",
    title: "Tag it",
    body: "Spot something off, add a context tag right on the video page. No account needed.",
  },
  {
    n: "02",
    title: "The crowd weighs in",
    body: "Others upvote. Votes are weighted by trust — a verified voter's veto outweighs a swarm.",
  },
  {
    n: "03",
    title: "It goes public at 30%",
    body: "Once a tag passes 30% of the weighted vote, the context pill shows for everyone.",
  },
];

export function HowItWorks() {
  return (
    <section className="nsb-section" id="how">
      <div className="nsb-container">
        <div className="nsb-section-head">
          <span className="nsb-eyebrow">How it works</span>
          <h2 className="nsb-h2">Context, built by the crowd.</h2>
          <p className="nsb-lede">
            Upvote-only and weighted by trust. No downvotes, no takedowns —
            competing tags simply dilute each other.
          </p>
        </div>
        <ol className="nsb-steps">
          {STEPS.map((step) => (
            <li key={step.n} className="nsb-step">
              <span className="nsb-step__n nsb-mono">{step.n}</span>
              <h3 className="nsb-step__title nsb-display">{step.title}</h3>
              <p className="nsb-step__body">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
