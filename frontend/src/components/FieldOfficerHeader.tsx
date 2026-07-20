import { Link } from "react-router-dom";
import { Smartphone } from "lucide-react";
import Logo from "./Logo";

export default function FieldOfficerHeader() {
  return (
    <header className="sticky top-0 z-20 bg-cream/90 backdrop-blur border-b border-ink/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
        <Link to="/dashboard">
          <Logo />
        </Link>
        <nav className="flex items-center gap-2 sm:gap-4">
          <Link
            to="/dashboard"
            className="text-sm font-medium text-ink/70 hover:text-forest px-2 py-1.5 rounded-md transition-colors"
          >
            Portfolio
          </Link>
          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-forest border border-forest/30 hover:bg-forest hover:text-cream px-3 py-1.5 rounded-full transition-colors"
          >
            <Smartphone size={15} />
            <span className="hidden sm:inline">Enterprise App View</span>
            <span className="sm:hidden">App View</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
