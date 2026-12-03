import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import BrandLogo from "../BrandLogo";
import ProfileDropdown from "../ProfileDropdown";
import { Menu, X, ArrowRight, LayoutDashboard } from "lucide-react";

const NAV_LINKS = [
  { label: "Product", href: "#features" },
  { label: "Solutions", href: "#why-apishield" },
  { label: "Documentation", href: "#how-it-works" },
];

export default function Navbar() {
  const { user, isLoading } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileMenuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-[#252828]/80 bg-[#090B0B]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Left: Existing APIShield logo and wordmark */}
        <BrandLogo size="md" to="/" />

        {/* Centre: Product, Solutions, Documentation */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-8 lg:gap-10">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-[13px] font-normal text-[#A1A1AA] transition-colors duration-150 hover:text-[#F1F1F1]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right: Auth navigation & logged-in state */}
        <div className="hidden md:flex items-center gap-4">
          {isLoading ? (
            <div
              className="h-4 w-4 animate-spin rounded-full border-2 border-[#252828] border-t-[#00D9A3]"
              aria-label="Checking session"
            />
          ) : user ? (
            <div className="flex items-center gap-3">
              <Link
                to="/dashboard"
                className="landing-btn-primary px-3.5 py-1.5 text-[13px]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Console</span>
              </Link>
              <ProfileDropdown />
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="px-2.5 py-1.5 text-[13px] font-normal text-[#A1A1AA] transition-colors duration-150 hover:text-[#F1F1F1]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="landing-btn-primary px-3.5 py-1.5 text-[13px]"
              >
                <span>Get started</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <div className="flex md:hidden items-center gap-2.5">
          {user && <ProfileDropdown />}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-[6px] border border-[#252828] bg-[#101212] p-2 text-[#A1A1AA] transition-colors hover:border-[#3A3F3F] hover:text-[#F1F1F1]"
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-[#252828] bg-[#101212] px-4 py-4 space-y-4">
          <nav aria-label="Mobile Primary" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="rounded-[6px] px-3 py-2 text-sm text-[#A1A1AA] transition-colors hover:bg-[#121414] hover:text-[#F1F1F1]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex flex-col gap-2.5 border-t border-[#252828] pt-3.5">
            {user ? (
              <Link
                to="/dashboard"
                onClick={() => setIsMobileMenuOpen(false)}
                className="landing-btn-primary w-full py-2.5 text-[13px]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Go to Console</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="landing-btn-secondary w-full py-2.5 text-[13px]"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="landing-btn-primary w-full py-2.5 text-[13px]"
                >
                  <span>Get started</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
