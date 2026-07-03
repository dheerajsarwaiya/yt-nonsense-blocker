import { Eye, Lock, Minimize2, Palette, ShieldCheck, Users } from "lucide-react";

const FEATURES = [
  {
    icon: Users,
    title: "Weighted consensus",
    body: "Trusted voters carry more weight; a veto can outweigh a spam swarm. Hard to game.",
  },
  {
    icon: Eye,
    title: "Informs, never censors",
    body: "Context pills add a note. Nothing is hidden, downranked, or blocked.",
  },
  {
    icon: ShieldCheck,
    title: "Fail-silent",
    body: "If anything goes wrong, YouTube behaves exactly as it did before. Always.",
  },
  {
    icon: Palette,
    title: "Natively themed",
    body: "Pills match YouTube's own type and colors, in both dark and light.",
  },
  {
    icon: Minimize2,
    title: "Uncluttered",
    body: "Never more than three pills on a video. Signal, not noise.",
  },
  {
    icon: Lock,
    title: "Anonymous",
    body: "No account, no email, no tracking to read or cast a vote.",
  },
];

export function Features() {
  return (
    <section className="nsb-section">
      <div className="nsb-container">
        <div className="nsb-section-head">
          <span className="nsb-eyebrow">Why trust it</span>
          <h2 className="nsb-h2">Designed to inform, not to censor.</h2>
        </div>
        <div className="nsb-grid">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="nsb-feature">
              <Icon className="nsb-feature__icon" strokeWidth={1.5} />
              <h3 className="nsb-feature__title">{title}</h3>
              <p className="nsb-feature__body">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
