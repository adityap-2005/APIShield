import { useEffect, useRef } from "react";
import { Activity, Check, FileText, KeyRound, Network, ShieldCheck, Users } from "lucide-react";
import Navbar from "../components/landing/Navbar";
import Hero from "../components/landing/Hero";
import Footer from "../components/landing/Footer";
import CapabilitiesStrip from "../components/landing/CapabilitiesStrip";
import GatewayDiagram from "../components/landing/GatewayDiagram";
import DashboardPreview from "../components/landing/DashboardPreview";
import LandingActions from "../components/landing/LandingActions";
import "../components/landing/landing.css";

const benefits = [
  "Centralized API access management.",
  "Encrypted credential storage.",
  "Role-based access control (RBAC).",
  "API key lifecycle management.",
];

const features = [
  [KeyRound, "API Key Management", "Generate, rotate, revoke and archive API keys through a centralized platform."],
  [Users, "Organizations & Projects", "Organize developers, resources and access using multi-tenant organization and project boundaries."],
  [Network, "Integrations", "Configure and manage third-party API integrations through a centralized gateway."],
  [ShieldCheck, "Access Control (RBAC)", "Manage organization and project permissions through role-based access control."],
  [Activity, "Analytics", "Monitor API usage, success rates and response times."],
  [FileText, "Audit Logs", "Track administrative actions across your organization."],
];

function openRequestExample(event) {
  if (!event.target.closest('[href="#how-it-works"]')) return;
  event.currentTarget.querySelector("#how-it-works").open = true;
}

export default function LandingPage() {
  const mainRef = useRef(null);

  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.dataset.visible = "true";
        observer.unobserve(entry.target);
      }
    });
    mainRef.current.querySelectorAll(".landing-reveal").forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="apishield-landing min-h-screen" onClick={openRequestExample}>
      <Navbar />
      <main ref={mainRef}>
        <Hero />
        <CapabilitiesStrip />
        <section id="why-apishield" className="landing-shell landing-why landing-reveal" aria-labelledby="landing-why-heading">
          <div>
            <p className="landing-kicker">Why APIShield</p>
            <h2 id="landing-why-heading" className="landing-heading">A secure layer between your apps and external APIs.</h2>
            <p className="landing-description">Stop sharing credentials across codebases. Control access, manage permissions and monitor API requests from a single platform.</p>
            <ul className="landing-benefits">
              {benefits.map((benefit) => <li key={benefit}><Check size={17} aria-hidden="true" />{benefit}</li>)}
            </ul>
          </div>
          <GatewayDiagram />
        </section>
        <section id="features" className="landing-shell landing-features landing-reveal" aria-labelledby="landing-features-heading">
          <p className="landing-kicker">Core features</p>
          <h2 id="landing-features-heading" className="landing-heading">Everything you need to manage and secure API access.</h2>
          <div className="landing-feature-grid">
            {features.map(([Icon, title, description]) => (
              <article className="landing-feature" key={title}>
                <Icon size={23} strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <DashboardPreview />
        <section className="landing-shell landing-cta landing-cta-grid landing-reveal" aria-labelledby="landing-cta-heading">
          <h2 id="landing-cta-heading" className="landing-heading">Ready to take control<br className="hidden sm:block" /> of your API infrastructure?</h2>
          <LandingActions />
        </section>
      </main>
      <Footer />
    </div>
  );
}
