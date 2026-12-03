import { Link } from "react-router-dom";
import "./brand-logo.css";

export function BrandSymbol({ className = "w-7 h-7" }) {
  return (
    <img
      src="/brand/apishield-symbol.svg"
      width="428"
      height="408"
      className={`brand-symbol ${className}`}
      alt=""
      aria-hidden="true"
    />
  );
}

const sizes = {
  sm: "brand-logo-sm",
  md: "brand-logo-md",
  lg: "brand-logo-lg",
  xl: "brand-logo-xl",
};

const artwork = {
  full: { src: "apishield-logo.svg", width: 1565, height: 408 },
  symbol: { src: "apishield-icon.svg", width: 432, height: 432 },
  wordmark: { src: "apishield-wordmark.svg", width: 1098, height: 183 },
};

export default function BrandLogo({ variant = "full", size = "md", badge = null, to = "/", className = "", onClick }) {
  const image = artwork[variant] || artwork.full;
  const content = (
    <span className={`brand-logo ${sizes[size] || sizes.md} ${className}`}>
      <img
        src={`/brand/${image.src}`}
        width={image.width}
        height={image.height}
        className={variant === "wordmark" ? "brand-logo-wordmark" : undefined}
        alt={to ? "" : "APIShield"}
      />
      {badge && <span className="brand-logo-badge">{badge}</span>}
    </span>
  );

  return to ? <Link to={to} onClick={onClick} aria-label="APIShield Home">{content}</Link> : content;
}
