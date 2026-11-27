import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import mark from "@/assets/brand/raouia-mark.png";

const NotFound = () => {
  const location = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="text-center">
        <img src={mark} alt="" className="mx-auto h-16 w-16 object-contain opacity-80" />
        <h1 className="mt-8 text-6xl font-semibold text-foreground" dir="ltr">404</h1>
        <p className="mt-4 text-xl text-muted-foreground">{t("notFound.message")}</p>
        <Link to="/" className="mt-8 inline-block font-semibold text-primary underline underline-offset-4 hover:no-underline">
          {t("notFound.returnHome")}
        </Link>
      </div>
    </main>
  );
};

export default NotFound;
