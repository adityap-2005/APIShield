import Navbar from "../components/landing/Navbar";
import Hero from "../components/landing/Hero";
import Footer from "../components/landing/Footer";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0d1117] text-[#f0f6fc]">
      <Navbar />
      <main>
        <Hero />
        <section id="features" className="scroll-mt-24 border-t border-white/10 bg-[#10161e]">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_2fr] lg:px-8">
            <h2 className="text-2xl font-semibold tracking-tight text-white">How the project controls the request</h2>
            <dl className="grid gap-6 sm:grid-cols-3">
              <div>
                <dt className="font-semibold text-white">Project keys</dt>
                <dd className="mt-2 text-sm leading-relaxed text-gray-300">Issue, rotate, or revoke keys for a project. Key secrets are stored as SHA-256 hashes.</dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Upstream routing</dt>
                <dd className="mt-2 text-sm leading-relaxed text-gray-300">Group upstream APIs in an integration. Each upstream defines its destination and any credentials APIShield sends to it.</dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Request history</dt>
                <dd className="mt-2 text-sm leading-relaxed text-gray-300">Use request status and latency to troubleshoot gateway traffic. Review key and configuration changes in audit logs.</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
