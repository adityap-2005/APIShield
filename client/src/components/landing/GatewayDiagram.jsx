import { Activity, Cloud, Code2, KeyRound } from "lucide-react";

import { BrandSymbol } from "../BrandLogo";

const paths = [
  ["M 134 110 H 217", "0s"],
  ["M 283 110 H 354", "1.1s"],
  ["M 354 47 C 327 47 338 110 283 110", "1.6s"],
  ["M 283 110 C 338 110 327 173 354 173", "2.1s"],
];

export default function GatewayDiagram() {
  return (
    <figure id="architecture" className="landing-diagram" aria-label="Client applications call the APIShield gateway. The gateway uses managed credentials to forward requests to external APIs and records usage analytics.">
      <svg className="landing-diagram-lines" viewBox="0 0 500 220" preserveAspectRatio="none" aria-hidden="true">
        {paths.map(([path, delay]) => (
          <g key={path}>
            <path d={path} fill="none" stroke="#3d4845" vectorEffect="non-scaling-stroke" />
            <circle className="arch-pulse-dot" r="2" fill="#00d9a3" style={{ offsetPath: `path("${path}")`, animationDelay: delay }} />
          </g>
        ))}
      </svg>
      <div className="landing-node landing-node-client"><Code2 aria-hidden="true" />Client Applications</div>
      <div className="landing-node landing-node-gateway">
        <BrandSymbol className="h-8 w-8" />
        APIShield Gateway
      </div>
      <div className="landing-node landing-node-credentials"><KeyRound aria-hidden="true" />Credential Management</div>
      <div className="landing-node landing-node-external"><Cloud aria-hidden="true" />External APIs</div>
      <div className="landing-node landing-node-analytics"><Activity aria-hidden="true" />Usage Analytics</div>
    </figure>
  );
}
