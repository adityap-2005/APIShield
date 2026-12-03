import LandingActions from "./LandingActions";
import DottedWave from "./DottedWave";

const SPARSE_DOTS = [
  { top: "22%", left: "14%", opacity: 0.45 },
  { top: "18%", right: "18%", opacity: 0.55 },
  { top: "42%", right: "8%", opacity: 0.35 },
  { top: "56%", left: "11%", opacity: 0.4 },
  { top: "62%", right: "14%", opacity: 0.45 },
  { top: "30%", left: "7%", opacity: 0.28 },
];

export default function Hero() {


  return (
    <section
      aria-labelledby="hero-heading"
      className="landing-hero relative flex items-center justify-center overflow-hidden bg-[#090B0B] px-4 pt-14 pb-36 sm:px-6 sm:pt-16 sm:pb-44 lg:px-8"
    >
      {/* Subtle grid background (outer edges visible, center kept near-black) */}
      <div
        className="landing-hero-grid pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      {/* Very subtle ambient emerald horizon tint */}
      <div
        className="landing-hero-ambient pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      {/* Sparse emerald dots on outer periphery */}
      <div className="pointer-events-none absolute inset-0 hidden sm:block" aria-hidden="true">
        {SPARSE_DOTS.map((dot, index) => (
          <span
            key={index}
            className="absolute h-[3px] w-[3px] rounded-full bg-[#00D9A3]"
            style={{
              top: dot.top,
              left: dot.left,
              right: dot.right,
              opacity: dot.opacity,
            }}
          />
        ))}
      </div>

      {/* Centered Hero Composition */}
      <div className="relative z-10 mx-auto w-full max-w-[900px] text-center">
        <div className="relative mx-auto w-fit px-3 py-4 sm:px-6 sm:py-5">
          {/* Minimal corner-bracket decorations framing the headline */}
          <span
            className="pointer-events-none absolute top-0 left-1 sm:left-0 h-7 w-7 sm:h-9 sm:w-9 border-t border-l border-[#00D9A3]/45"
            aria-hidden="true"
          />
          <span
            className="pointer-events-none absolute right-1 bottom-0 sm:right-0 h-7 w-7 sm:h-9 sm:w-9 border-b border-r border-[#00D9A3]/45"
            aria-hidden="true"
          />

          <h1
            id="hero-heading"
            className="font-display-mono font-normal tracking-[-0.03em] text-[#F1F1F1] leading-[1.14] landing-enter"
            style={{ fontSize: "clamp(1.65rem, 5.6vw, 5.75rem)" }}
          >
            <span className="block">Your APIs.</span>
            <span className="block">
              Your{" "}
              <span
                className="font-editorial text-[#00D9A3] inline-block"
                style={{ fontSize: "1.12em", lineHeight: 0.95 }}
              >
                control.
              </span>
            </span>
            <span className="block">Zero compromise.</span>
          </h1>

          <p className="font-tech-mono mx-auto mt-6 max-w-[490px] text-[13px] sm:text-[14.5px] leading-[1.65] text-[#A1A1AA] landing-enter landing-enter-delay-1">
            Centralized API access management, credential protection and usage monitoring — built for developers.
          </p>
        </div>

        <LandingActions className="landing-hero-actions landing-enter landing-enter-delay-2" />
      </div>

      {/* Subtle animated dotted wave mesh near bottom of hero */}
      <DottedWave />
    </section>
  );
}
