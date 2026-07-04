import { Link } from "@tanstack/react-router";

import { CHROME_STORE_URL } from "./constants";

export function Nav() {
  return (
    <header className="nsb-nav">
      <div className="nsb-container nsb-nav__inner">
        <a href="#top" className="nsb-wordmark">
          <span className="nsb-wordmark__dot" aria-hidden="true" />
          NonsenseFlag
        </a>
        <nav className="nsb-nav__links nsb-mono">
          <a href="#how">How it works</a>
          <a href="#flags">What it flags</a>
          {/* <Link to="/login">Sign in</Link> */}
        </nav>
        <a
          href={CHROME_STORE_URL}
          target="_blank"
          rel="noreferrer"
          className="nsb-btn nsb-btn-primary nsb-nav__cta"
        >
          Add to Chrome
        </a>
      </div>
    </header>
  );
}
