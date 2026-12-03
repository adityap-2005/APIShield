import { Lock, Layers, BarChart2, ShieldCheck } from "lucide-react";

const CAPABILITIES = [
  {
    title: "Secure Access",
    description: "Protect your API credentials.",
    icon: Lock,
  },
  {
    title: "Multi-Tenancy",
    description: "Manage multiple organizations and projects.",
    icon: Layers,
  },
  {
    title: "Usage Analytics",
    description: "Track and analyze API usage.",
    icon: BarChart2,
  },
  {
    title: "Audit Logging",
    description: "Monitor administrative activity.",
    icon: ShieldCheck,
  },
];

export default function CapabilitiesStrip() {
  return (
    <section
      id="capabilities"
      aria-label="Platform capabilities"
      className="scroll-mt-20 bg-[#090B0B]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 gap-y-2 md:grid-cols-4 md:divide-x md:divide-[#252828]">
          {CAPABILITIES.map(({ title, description, icon: Icon }) => (
            <div
              key={title}
              className="flex flex-col items-center px-2 py-4 text-center sm:px-4 sm:py-5"
            >
              <Icon
                className="h-6 w-6 text-[#00D9A3]"
                strokeWidth={1.65}
                aria-hidden="true"
              />
              <h2 className="mt-3 text-[14px] font-medium tracking-[-0.01em] text-[#F1F1F1]">
                {title}
              </h2>
              <p className="mt-1.5 max-w-[230px] text-[12.5px] leading-relaxed text-[#A1A1AA]">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
