import { createFileRoute } from "@tanstack/react-router";

import { Features } from "@/components/landing/Features";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Nav } from "@/components/landing/Nav";
import { Problem } from "@/components/landing/Problem";
import { Tags } from "@/components/landing/Tags";

import "@/components/landing/landing.css";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="nsb-landing">
      <Nav />
      <main>
        <Hero />
        <Problem />
        <HowItWorks />
        <Tags />
        <Features />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
