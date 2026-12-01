// Shared building blocks of the admin app.
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export const useFormat = () => {
  const { i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-DZ" : "fr-DZ";
  return {
    // Isolated left-to-right so Arabic text never flips it to "DA 15.000".
    money: (n: number | string) =>
      `\u2066${Number(n || 0).toLocaleString(locale, { maximumFractionDigits: 0 })} DA\u2069`,
    number: (n: number) => Number(n || 0).toLocaleString(locale),
    date: (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }),
    dateTime: (iso: string) =>
      new Date(iso).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
    time: (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
    relative: (iso: string) => {
      const diff = (Date.now() - new Date(iso).getTime()) / 1000;
      const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
      if (diff < 60) return rtf.format(0, "minute");
      if (diff < 3600) return rtf.format(-Math.round(diff / 60), "minute");
      if (diff < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
      if (diff < 86400 * 7) return rtf.format(-Math.round(diff / 86400), "day");
      return new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short" });
    },
  };
};

/** Page title block of a section: title, one line of help, actions on the side. */
export const SectionHeader = ({ title, help, actions }: { title: string; help?: string; actions?: ReactNode }) => (
  <header className="flex flex-wrap items-end justify-between gap-4 mb-8">
    <div className="min-w-0">
      <h1 className="font-display text-3xl sm:text-[2.6rem] leading-tight text-foreground">{title}</h1>
      {help && <p className="mt-2 text-muted-foreground max-w-[60ch]">{help}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

/** A white surface. `flush` drops the inner padding for tables and lists. */
export const Panel = ({ title, aside, children, className, flush }: {
  title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; flush?: boolean;
}) => (
  <section className={cn("rounded-[1.25rem] bg-card ring-1 ring-[#E7D9D3]", className)}>
    {(title || aside) && (
      <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3">
        {title && <h2 className="font-display text-lg text-foreground">{title}</h2>}
        {aside}
      </div>
    )}
    <div className={flush ? "" : "px-6 pb-6"}>{children}</div>
  </section>
);

export const Empty = ({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center justify-center text-center py-14 px-6">
    {icon && <div className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-[#F3E7E2] text-primary">{icon}</div>}
    <p className="font-display text-lg text-foreground">{title}</p>
    {text && <p className="mt-1 text-sm text-muted-foreground max-w-[42ch]">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-[#E6F0E8] text-[#2F5D3A]",
  pending: "bg-[#F6EBD6] text-[#7A5517]",
  rejected: "bg-[#F6E1E1] text-[#8A2A2A]",
  failed: "bg-[#F6E1E1] text-[#8A2A2A]",
  canceled: "bg-muted text-muted-foreground",
  approved: "bg-[#E6F0E8] text-[#2F5D3A]",
  draft: "bg-muted text-muted-foreground",
};

export const StatusPill = ({ status, label }: { status: string; label: string }) => (
  <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
    STATUS_STYLE[status] ?? "bg-muted text-muted-foreground")}>
    {label}
  </span>
);

/** Round initials, tinted from the palette by the name. */
const AVATAR_TINTS = ["bg-[#5A1A2B] text-[#F7F1EE]", "bg-[#B4786C] text-white", "bg-[#C9A46A] text-[#141012]", "bg-[#EFE2DD] text-[#5A1A2B]"];
export const Avatar = ({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) => {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
  const tint = AVATAR_TINTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TINTS.length];
  const dims = size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm";
  return <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full font-semibold", dims, tint)}>{initials}</span>;
};

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn("animate-pulse rounded-xl bg-[#EFE2DD]/70", className)} />
);
