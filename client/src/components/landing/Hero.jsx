import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import DashboardPreview from "./DashboardPreview";

export default function Hero() {
  const { user } = useAuth();

  return (
    <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:px-8 lg:py-24">
      <div>
        <h1 className="max-w-xl text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[3.75rem]">
          Give each project a key for its <span className="text-emerald-400">upstream APIs.</span>
        </h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-gray-300">
          APIShield validates project keys, forwards requests to your configured upstreams, and records the response status and latency.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Link to={user ? "/dashboard" : "/register"} className="btn-primary px-4 py-2.5">
            {user ? "Open console" : "Create account"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a href="#how-it-works" className="text-sm font-medium text-gray-300 underline-offset-4 hover:text-white hover:underline">
            Follow a request
          </a>
        </div>
      </div>
      <DashboardPreview />
    </section>
  );
}
