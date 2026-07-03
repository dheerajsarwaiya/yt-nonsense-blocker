import { CATEGORY_TAG_GROUPS, COMMON_TAGS } from "./constants";

function TagPill({ label }: { label: string }) {
  return (
    <span className="nsb-pill">
      <span className="nsb-pill__i">ⓘ</span>
      {label}
    </span>
  );
}

export function Tags() {
  return (
    <section className="nsb-section" id="flags">
      <div className="nsb-container">
        <div className="nsb-section-head">
          <span className="nsb-eyebrow">What it flags</span>
          <h2 className="nsb-h2">A shared vocabulary for synthetic media.</h2>
          <p className="nsb-lede">
            A small, strict set of tags — common ones for every video, plus a few
            tuned to the category you're watching.
          </p>
        </div>
        <div className="nsb-tags">
          <div className="nsb-tags__group">
            <span className="nsb-tags__label nsb-mono">Common · every video</span>
            <div className="nsb-tags__row">
              {COMMON_TAGS.map((tag) => (
                <TagPill key={tag} label={tag} />
              ))}
            </div>
          </div>
          {CATEGORY_TAG_GROUPS.map((group) => (
            <div key={group.category} className="nsb-tags__group">
              <span className="nsb-tags__label nsb-mono">{group.category}</span>
              <div className="nsb-tags__row">
                {group.tags.map((tag) => (
                  <TagPill key={tag} label={tag} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
