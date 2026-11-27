import type { ReactNode } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import mark from "@/assets/brand/raouia-mark.png";

/** Shared frame for the sign-in, sign-up and password pages. */
const AuthShell = ({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) => (
  <div className="min-h-screen bg-background flex flex-col">
    <Navbar />
    <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center pt-24 pb-16 px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 sm:p-9 shadow-card">
        <img src={mark} alt="" className="h-10 w-10 object-contain mb-6" />
        <h1 className="text-3xl font-semibold text-foreground">{title}</h1>
        {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </main>
    <Footer />
  </div>
);

export default AuthShell;
