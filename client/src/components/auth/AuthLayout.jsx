import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Code2, Server, Users, Cloud, Layers, BarChart3 } from "lucide-react";
import BrandLogo, { BrandSymbol } from "../BrandLogo";
import "./auth.css";

const leftNodes = [[Code2, "Your App"], [Server, "Your Team"], [Users, "Your Projects"]];
const rightNodes = [[Cloud, "External APIs"], [Layers, "Integrations"], [BarChart3, "Analytics"]];
const rows = [32.5, 130, 227.5];
const paths = rows.flatMap((y) => [
  `M 196 ${y} H 208 C 274 ${y} 253 130 318 130 H 329`,
  `M 471 130 H 482 C 547 130 526 ${y} 592 ${y} H 604`,
]);

function AuthArchitectureDiagram() {
  return (
    <figure className="auth-diagram" aria-label="APIShield connects your apps, teams and projects with external APIs, integrations and analytics.">
      <svg className="auth-connections" viewBox="0 0 800 260" preserveAspectRatio="none" aria-hidden="true">
        {paths.map((path, index) => (
          <g key={path}>
            <path d={path} fill="none" stroke="#46484a" vectorEffect="non-scaling-stroke" />
            <circle className="auth-pulse" r="2.6">
              <animateMotion path={path} dur="5s" begin={`${index * -1.45}s`} repeatCount="indefinite" />
            </circle>
          </g>
        ))}
      </svg>
      {[...leftNodes, ...rightNodes].map(([Icon, label], index) => (
        <div className={`auth-node auth-node-${index < 3 ? "left" : "right"}`} key={label} style={{ gridRow: index % 3 + 1 }}>
          <Icon aria-hidden="true" strokeWidth={1.7} />{label}
        </div>
      ))}
      <div className="auth-node auth-node-hub">
        <BrandSymbol className="auth-hub-logo" />
        APIShield
      </div>
    </figure>
  );
}

function AuthBrandingPanel() {
  return (
    <aside className="auth-branding" aria-label="About APIShield">
      <BrandLogo size="xl" to="/" />
      <div className="auth-brand-content">
        <p className="auth-kicker">Secure · Manage · Monitor</p>
        <p className="auth-brand-heading">Your APIs.<br />Under <em>control.</em></p>
        <p className="auth-brand-description">A developer platform for secure API access management, credential protection and usage monitoring.</p>
        <AuthArchitectureDiagram />
      </div>
    </aside>
  );
}

export default function AuthLayout({ title, description, children }) {
  return (
    <div className="auth-redesign">
      <AuthBrandingPanel />
      <main className="auth-panel">
        <div className="auth-panel-inner">
          <div className="auth-mobile-brand"><BrandLogo size="lg" to="/" /></div>
          <h1>{title}</h1>
          {description && <p className="auth-intro">{description}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}

export function AuthInput({ label, icon: Icon, type = "text", hint, invalid, ...input }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const hintId = hint ? `${input.id}-hint` : undefined;
  const VisibilityIcon = visible ? EyeOff : Eye;

  return (
    <div className="auth-field">
      <label htmlFor={input.id}>{label}</label>
      <div className={`auth-input-wrap${isPassword ? " auth-input-password" : ""}`}>
        <Icon className="auth-input-icon" aria-hidden="true" size={19} strokeWidth={1.7} />
        <input {...input} type={visible ? "text" : type} aria-invalid={invalid || undefined} aria-describedby={hintId} />
        {isPassword && (
          <button type="button" className="auth-visibility" disabled={input.disabled} aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}>
            <VisibilityIcon size={20} aria-hidden="true" />
          </button>
        )}
      </div>
      {hint && <p className="auth-hint" id={hintId}>{hint}</p>}
    </div>
  );
}

export function AuthSubmit({ children, disabled, busy }) {
  return (
    <button className="auth-primary" type="submit" disabled={disabled} aria-busy={busy}>
      {children}
      {!busy && <ArrowRight size={20} aria-hidden="true" />}
    </button>
  );
}

export function GoogleAuthButton({ disabled, loading, onStart }) {
  function continueWithGoogle() {
    if (disabled || loading) return;
    onStart(true);
    window.location.assign("/api/v1/auth/google/start");
  }

  return (
    <>
      <div className="auth-divider">or continue with</div>
      <button type="button" className="auth-google" disabled={disabled || loading} aria-busy={loading} onClick={continueWithGoogle}>
        <svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
        {loading ? "Connecting to Google..." : "Continue with Google"}
      </button>
    </>
  );
}
