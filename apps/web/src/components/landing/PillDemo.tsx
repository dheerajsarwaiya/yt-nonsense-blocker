// The signature: a faithful YouTube watch-title fragment where the NSB context
// pills fade + rise in underneath, mirroring the real extension's injection.

function Pill({ label, delay }: { label: string; delay: number }) {
  return (
    <span
      className="nsb-pill nsb-pill--teal nsb-reveal"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="nsb-pill__i">ⓘ</span>
      {label}
    </span>
  );
}

export function PillDemo() {
  return (
    <div className="nsb-demo" aria-hidden="true">
      <div className="nsb-demo__chrome nsb-mono">▶ youtube.com/watch</div>

      <h3 className="nsb-demo__title">
        “Leaked” AI footage of the moon landing — the truth they hid
      </h3>

      <div className="nsb-demo__meta nsb-mono">
        <span className="nsb-demo__avatar" />
        Astro Unexplained · 2.1M views · 3 days ago
      </div>

      <div className="nsb-demo__pills">
        <Pill label="AI Voice Clone" delay={520} />
        <Pill label="Misleading Context" delay={720} />
      </div>

      <div
        className="nsb-demo__caption nsb-mono nsb-reveal"
        style={{ animationDelay: "980ms" }}
      >
        community-verified · 62% agree
      </div>
    </div>
  );
}
