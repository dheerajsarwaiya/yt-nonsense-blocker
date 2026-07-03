import { Bot, Newspaper, ScanFace } from "lucide-react";

const PROBLEMS = [
  {
    icon: Bot,
    title: "AI slop",
    body: "Mass-produced, low-effort AI video floods every feed and buries the real thing.",
  },
  {
    icon: ScanFace,
    title: "Deepfake scams",
    body: "Cloned voices and faces push fake endorsements and impersonate real people.",
  },
  {
    icon: Newspaper,
    title: "Fabricated events",
    body: "Synthetic footage gets passed off as real news, sports, and history.",
  },
];

export function Problem() {
  return (
    <section className="nsb-section">
      <div className="nsb-container">
        <div className="nsb-section-head">
          <span className="nsb-eyebrow">The problem</span>
          <h2 className="nsb-h2">YouTube is drowning in synthetic noise.</h2>
          <p className="nsb-lede">
            Centralized detectors and static blocklists can't keep up — and they
            get it wrong. The people watching can.
          </p>
        </div>
        <div className="nsb-cards">
          {PROBLEMS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="nsb-card">
              <Icon className="nsb-card__icon" strokeWidth={1.5} />
              <h3 className="nsb-card__title">{title}</h3>
              <p className="nsb-card__body">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
