import { Link } from "react-router-dom";
import BrandLogo from "../BrandLogo";

export default function Footer() {
  return (
    <footer className="border-t border-[#252828]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-[#A1A1AA] sm:px-6 lg:px-8">
        <BrandLogo size="md" to="/" />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          <a href="#how-it-works" className="hover:text-white">Request example</a>
          <Link to="/login" className="hover:text-white">Sign in</Link>
        </nav>
      </div>
    </footer>
  );
}
