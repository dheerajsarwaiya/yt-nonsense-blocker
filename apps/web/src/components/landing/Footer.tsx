import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="nsb-footer">
      <div className="nsb-container nsb-footer__inner">
        <div className="nsb-wordmark">
          <span className="nsb-wordmark__dot" aria-hidden="true" />
          NonsenseFlag
        </div>
        <nav className="nsb-footer__links nsb-mono">
          <a href="/#how">How it works</a>
          <a href="/#flags">What it flags</a>
          <Link to="/privacy">Privacy</Link>
        </nav>
        <p className="nsb-footer__fine nsb-mono">
          nonsenseflag.com · anonymous, no tracking
        </p>
      </div>
    </footer>
  );
}
