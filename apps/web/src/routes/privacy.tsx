import { createFileRoute } from "@tanstack/react-router";

import { Footer } from "@/components/landing/Footer";
import { Nav } from "@/components/landing/Nav";

import "@/components/landing/landing.css";

export const Route = createFileRoute("/privacy")({
  component: Privacy,
});

function Privacy() {
  return (
    <div className="nsb-landing">
      <Nav />
      <main className="nsb-section">
        <div className="nsb-container">
          <div className="nsb-section-head">
            <span className="nsb-eyebrow">Privacy</span>
            <h1 className="nsb-h2">Privacy Policy</h1>
            <p className="nsb-lede">Last updated: July 4, 2026</p>
          </div>

          <div className="nsb-prose">
            <p>
              NonsenseFlag is a browser extension that shows community-verified
              context on YouTube. It is built to inform, not to track. This policy
              explains exactly what data the extension and website handle.
            </p>

            <h2>What the extension collects</h2>
            <ul>
              <li>
                <strong>An anonymous ID.</strong> On first use, the extension
                generates a random 64-character ID and stores it in your browser
                (<code>chrome.storage.local</code>). It is not linked to your
                Google account, your name, your email, or any personal
                information. It exists only to attribute your votes and enforce
                the limit of two tags per video.
              </li>
              <li>
                <strong>YouTube video IDs.</strong> When you open a video or a
                page with thumbnails, the extension sends the relevant YouTube
                video ID(s) to our API to look up or submit context tags. That is
                the only information sent.
              </li>
            </ul>

            <h2>What it does not collect</h2>
            <ul>
              <li>
                No Google account, sign-in, watch history, or personal profile.
              </li>
              <li>No names, emails, or contact details to read or cast votes.</li>
              <li>No analytics, advertising, tracking pixels, or cookies.</li>
              <li>We never sell or share your data with anyone.</li>
            </ul>

            <h2>Website accounts (admins only)</h2>
            <p>
              The extension needs no account. Separately, the website's admin
              console lets designated admins manage trusted voters. If you create
              an account there, we store your name and email through our
              authentication system solely to sign you in. Regular use of the
              extension involves no account.
            </p>

            <h2>Where data lives</h2>
            <p>
              Votes and the resulting community tags are stored on our own server.
              Your anonymous ID stays in your browser until you clear the
              extension's storage or uninstall it. The extension communicates only
              with our own API (<code>api.nonsenseflag.com</code>) — there are no
              third-party services.
            </p>

            <h2>Your choices</h2>
            <ul>
              <li>
                Deselect a tag in the extension to remove your vote for it.
              </li>
              <li>
                Uninstalling the extension (or clearing its site data) removes the
                anonymous ID from your browser.
              </li>
            </ul>

            <h2>Changes</h2>
            <p>
              We may update this policy; material changes will be reflected by the
              date above.
            </p>

            <h2>Contact</h2>
            <p>
              Questions? Email <a href="mailto:privacy@nonsenseflag.com">privacy@nonsenseflag.com</a>.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
