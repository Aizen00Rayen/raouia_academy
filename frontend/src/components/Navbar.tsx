import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X, LogOut, LayoutDashboard, Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { setLanguage } from "@/i18n";
import { logout } from "@/lib/auth";
import logo from "@/assets/brand/raouia-mark.png";
import { BRAND } from "@/config/brand";

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const token = localStorage.getItem("access_token");
  const role = localStorage.getItem("user_role");

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const toggleLanguage = () => setLanguage(i18n.language === "ar" ? "fr" : "ar");

  const links = [
    { label: t("nav.home"), href: "/" },
    { label: t("nav.courses"), href: "/courses" },
    { label: t("nav.about"), href: "/about" },
    { label: t("nav.faq"), href: "/faq" },
    { label: t("nav.contact"), href: "/contact" },
  ];

  const LanguageToggle = ({ className = "" }: { className?: string }) => (
    <Button
      variant="outline"
      size="sm"
      className={`gap-1.5 font-semibold ${className}`}
      onClick={toggleLanguage}
      aria-label="Changer de langue"
    >
      <Languages size={16} />
      {i18n.language === "ar" ? "FR" : "AR"}
    </Button>
  );

  return (
    <>
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
    >
      {t("nav.skipToContent")}
    </a>
    <header className="fixed top-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-xl border-b border-border">
      <div className="container flex items-center justify-between h-16 md:h-20">
        <Link to="/" className="flex items-center gap-2">
          <img src={logo} alt="" className="h-9 w-9 object-contain" />
          <span className="font-display text-xl tracking-wide text-foreground" dir="ltr">
            {BRAND.shortName} <span className="font-sans text-xs font-medium uppercase tracking-[0.3em] text-muted-foreground">Academy</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <Link
              key={l.href}
              to={l.href}
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <LanguageToggle />
          {token ? (
            <>
              {role === "admin" && (
                <Link to="/admin-dashboard">
                  <Button variant="ghost" size="sm" className="gap-2">
                    <LayoutDashboard size={16} />
                    {t("nav.adminDashboard")}
                  </Button>
                </Link>
              )}
              {(role === "manager" || role === "confirmatrice") && (
                <Link to="/crm">
                  <Button variant="ghost" size="sm" className="gap-2">
                    <LayoutDashboard size={16} />
                    {t("nav.teamSpace")}
                  </Button>
                </Link>
              )}
              {role === "student" && (
                <Link to="/student-dashboard">
                  <Button variant="ghost" size="sm" className="gap-2">
                    <LayoutDashboard size={16} />
                    {t("nav.studentDashboard")}
                  </Button>
                </Link>
              )}
              <Button variant="outline" size="sm" className="gap-2" onClick={handleLogout}>
                <LogOut size={16} />
                {t("nav.logout")}
              </Button>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  {t("nav.login")}
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm" className="gradient-primary text-primary-foreground border-0">
                  {t("nav.start")}
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <div className="md:hidden flex items-center gap-2">
          <LanguageToggle className="px-2.5" />
          <button
            className="p-2 text-foreground"
            onClick={() => setOpen(!open)}
            aria-label={t("nav.menu")}
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden bg-card border-b border-border px-6 pb-6 pt-2 space-y-4">
          {links.map((l) => (
            <Link
              key={l.href}
              to={l.href}
              className="block text-sm font-medium text-muted-foreground"
              onClick={() => setOpen(false)}
            >
              {l.label}
            </Link>
          ))}
          <div className="flex flex-col gap-3 pt-2">
            {token ? (
              <>
                {role === "admin" && (
                  <Link to="/admin-dashboard" className="w-full" onClick={() => setOpen(false)}>
                    <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
                      <LayoutDashboard size={16} /> {t("nav.adminDashboard")}
                    </Button>
                  </Link>
                )}
                {(role === "manager" || role === "confirmatrice") && (
                  <Link to="/crm" className="w-full" onClick={() => setOpen(false)}>
                    <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
                      <LayoutDashboard size={16} /> {t("nav.teamSpace")}
                    </Button>
                  </Link>
                )}
                {role === "student" && (
                  <Link to="/student-dashboard" className="w-full" onClick={() => setOpen(false)}>
                    <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
                      <LayoutDashboard size={16} /> {t("nav.studentDashboard")}
                    </Button>
                  </Link>
                )}
                <Button variant="outline" size="sm" className="w-full justify-start gap-2" onClick={() => { handleLogout(); setOpen(false); }}>
                  <LogOut size={16} /> {t("nav.logout")}
                </Button>
              </>
            ) : (
              <div className="flex gap-3">
                <Link to="/login" className="flex-1" onClick={() => setOpen(false)}>
                  <Button variant="ghost" size="sm" className="w-full">{t("nav.login")}</Button>
                </Link>
                <Link to="/register" className="flex-1" onClick={() => setOpen(false)}>
                  <Button size="sm" className="w-full gradient-primary text-primary-foreground border-0">{t("nav.start")}</Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
    </>
  );
};

export default Navbar;
