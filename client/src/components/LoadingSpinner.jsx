import { BrandSymbol } from "./BrandLogo";
import "./loading-spinner.css";

export default function LoadingSpinner({
  message = "Loading...",
  size = "md",
  className = "",
  fullScreen = false,
}) {
  return (
    <div
      role="status"
      aria-label={message ? undefined : "Loading"}
      className={`shield-loader shield-loader--${size} ${fullScreen ? "shield-loader-screen" : ""} ${className}`}
    >
      <span className="shield-loader-mark" aria-hidden="true">
        <BrandSymbol className="shield-loader-symbol" />
      </span>
      {message && <p>{message}</p>}
    </div>
  );
}
