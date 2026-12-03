import { ArrowRight, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function LandingActions({ className = "" }) {
  const { user } = useAuth();

  return (
    <div className={`landing-actions ${className}`}>
      <Link to={user ? "/dashboard" : "/register"} className="landing-btn-primary">
        {user ? "Open console" : "Get started"}
        <ArrowRight size={17} aria-hidden="true" />
      </Link>
      <a href="#how-it-works" className="landing-btn-secondary">
        <BookOpen size={18} aria-hidden="true" />
        View documentation
      </a>
    </div>
  );
}
