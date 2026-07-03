import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="nsb-footer">
      <div className="nsb-container nsb-footer__inner">
        <div className="nsb-wordmark">
          <span className="nsb-wordmark__dot" aria-hidden="true" />
          NSB
        </div>
        <nav className="nsb-footer__links nsb-mono">
          <a href="#how">How it works</a>
          <a href="#flags">What it flags</a>
          <Link to="/login">Sign in</Link>
        </nav>
        <p className="nsb-footer__fine nsb-mono">
          community context for youtube · anonymous, no tracking
        </p>
      </div>
    </footer>
  );
}
