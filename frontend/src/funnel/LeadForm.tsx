// The funnel form, set like a wedding invitation card: Raouia's world is brides.
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Instagram, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { track } from "@/lib/pixel";
import { BRAND } from "@/config/brand";
import { isAlgerianMobile, WILAYAS } from "./wilayas";
import { useMoney, type Offer, type OfferKey } from "@/components/offers/OfferCards";

type Choice = { key: string; options: string[] };
const CHOICES: Choice[] = [
  { key: "level", options: ["beginner", "basics", "pro"] },
  { key: "goal", options: ["self", "work"] },
  { key: "best_time", options: ["morning", "afternoon", "evening", "any"] },
];
const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;

const input = "w-full rounded-2xl border border-[#E4D3CC] bg-white px-4 py-3.5 text-base outline-none transition focus:border-[#5A1A2B] focus:ring-4 focus:ring-[#5A1A2B]/10";

const LeadForm = ({ courseId, offers = [], offer, onOfferChange }: {
  courseId?: number; offers?: Offer[]; offer: OfferKey | ""; onOfferChange: (o: OfferKey) => void;
}) => {
  const money = useMoney();
  const { t, i18n } = useTranslation();
  const [v, setV] = useState({ full_name: "", phone: "", wilaya: "", level: "", goal: "", best_time: "", website: "" });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const tracking = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    return { ...Object.fromEntries(UTM.map((k) => [k, p.get(k) ?? ""])), referrer: document.referrer.slice(0, 300) };
  }, []);
  useEffect(() => { if (state === "done") document.getElementById("form")?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [state]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (v.full_name.trim().length < 2) errs.full_name = t("funnel.form.errName");
    if (!isAlgerianMobile(v.phone)) errs.phone = t("funnel.form.errPhone");
    if (!consent) errs.consent = t("funnel.form.errConsent");
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    setState("sending");
    try {
      const r = await fetch("/api/funnel/leads/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v, ...tracking, offer, course_id: courseId }),
      });
      if (r.ok) {
        track("Lead", { content_name: "masterclass", content_category: v.level || "unknown" });
        setState("done");
        return;
      }
      const data = await r.json().catch(() => ({}));
      if (r.status === 429) setErrors({ form: t("funnel.form.errTooMany") });
      else setErrors({ phone: data.phone ? t("funnel.form.errPhone") : "", full_name: data.full_name ? t("funnel.form.errName") : "", form: data.phone || data.full_name ? "" : t("funnel.form.errGeneric") });
    } catch {
      setErrors({ form: t("funnel.form.errNetwork") });
    }
    setState("idle");
  };

  const frame = "relative rounded-[2rem] bg-[#FFFCFA] p-2 shadow-[0_30px_80px_-40px_rgba(74,21,35,0.45)] ring-1 ring-[#C9A46A]/60";
  if (state === "done") {
    return (
      <div className={frame}>
        <div className="rounded-[1.6rem] border border-[#C9A46A]/50 px-6 py-12 text-center" role="status">
          <CheckCircle2 className="mx-auto h-14 w-14 text-[#5A1A2B]" aria-hidden="true" />
          <h3 className="mt-5 font-display text-3xl text-[#141012]">{t("funnel.thanks.title", { name: v.full_name.split(" ")[0] })}</h3>
          <p className="mt-3 text-[#5E4F53] leading-relaxed max-w-[36ch] mx-auto">{t("funnel.thanks.text")}</p>
          <p className="mt-2 text-sm text-[#7A6A6E]">{t("funnel.thanks.phone", { phone: v.phone })}</p>
          <a href={BRAND.social.instagram} target="_blank" rel="noopener noreferrer"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#5A1A2B] px-6 py-3 text-[#F7F1EE] hover:bg-[#4A1523]">
            <Instagram className="h-4 w-4" aria-hidden="true" />{t("funnel.thanks.instagram")}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className={frame}>
      <form id="lead-form" noValidate onSubmit={submit} className="scroll-mt-4 rounded-[1.6rem] border border-[#C9A46A]/50 px-5 py-7 sm:px-8 sm:py-9 space-y-5">
        <div className="text-center">
          <p className="font-display text-[1.7rem] sm:text-3xl leading-tight text-[#141012]">{t("funnel.form.title")}</p>
          <p className="mt-2 text-sm text-[#7A6A6E]">{t("funnel.form.subtitle")}</p>
        </div>

        {/* Bots fill every field; people never see this one. */}
        <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
          <label>Website<input tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => setV((prev) => ({ ...prev, website: e.target.value }))} /></label>
        </div>

        <div>
          <label htmlFor="f-full_name" className="block text-sm font-medium text-[#3A2E31]">{t("funnel.form.name")}</label>
          <input id="f-full_name" autoComplete="name" className={cn(input, "mt-1.5", errors.full_name && "border-[#B42318]")} value={v.full_name}
            onChange={(e) => setV((prev) => ({ ...prev, full_name: e.target.value }))} maxLength={120} aria-invalid={!!errors.full_name} aria-describedby="e-name" dir="auto" />
          {errors.full_name && <p id="e-name" className="mt-1 text-sm text-[#B42318]">{errors.full_name}</p>}
        </div>
        <div>
          <label htmlFor="f-phone" className="block text-sm font-medium text-[#3A2E31]">{t("funnel.form.phone")}</label>
          <input id="f-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="06 XX XX XX XX" className={cn(input, "mt-1.5 tabular-nums", errors.phone && "border-[#B42318]")}
            value={v.phone} onChange={(e) => setV((prev) => ({ ...prev, phone: e.target.value }))} maxLength={20} aria-invalid={!!errors.phone} aria-describedby="e-phone" dir="ltr" />
          {errors.phone ? <p id="e-phone" className="mt-1 text-sm text-[#B42318]">{errors.phone}</p> : <p id="e-phone" className="mt-1 text-xs text-[#7A6A6E]">{t("funnel.form.phoneHint")}</p>}
        </div>
        <div>
          <label htmlFor="f-wilaya" className="block text-sm font-medium text-[#3A2E31]">{t("funnel.form.wilaya")}</label>
          <input id="f-wilaya" list="wilayas" className={cn(input, "mt-1.5")} value={v.wilaya} onChange={(e) => setV((prev) => ({ ...prev, wilaya: e.target.value }))} maxLength={60} autoComplete="address-level1" dir="auto" />
          <datalist id="wilayas">{WILAYAS.map((w, i) => <option key={w.fr} value={i18n.language === "ar" ? w.ar : w.fr}>{String(i + 1).padStart(2, "0")}</option>)}</datalist>
        </div>

        {offers.length > 0 && (
          <fieldset>
            <legend className="text-sm font-medium text-[#3A2E31]">{t("funnel.form.offer")}</legend>
            <div className="mt-2 grid gap-2">
              {offers.map((o) => {
                const on = offer === o.key;
                return (
                  <label key={o.key} className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 ring-1 transition-colors focus-within:ring-2 focus-within:ring-[#5A1A2B]",
                    on ? "bg-[#5A1A2B] text-[#F7F1EE] ring-[#5A1A2B]" : "bg-white text-[#3A2E31] ring-[#E4D3CC] hover:ring-[#B4786C]")}>
                    <input type="radio" name="offer" value={o.key} checked={on} className="sr-only" onChange={() => onOfferChange(o.key)} />
                    <span className="font-medium">{t(`offers.name.${o.key}`)}</span>
                    <span className="whitespace-nowrap text-sm opacity-85">{money(o.discounted_price)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {CHOICES.map(({ key, options }) => (
          <fieldset key={key}>
            <legend className="text-sm font-medium text-[#3A2E31]">{t(`funnel.form.${key}`)}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {options.map((o) => {
                const on = v[key as keyof typeof v] === o;
                return (
                  <label key={o} className={cn("cursor-pointer rounded-full px-4 py-2 text-sm ring-1 transition-colors focus-within:ring-2 focus-within:ring-[#5A1A2B]",
                    on ? "bg-[#5A1A2B] text-[#F7F1EE] ring-[#5A1A2B]" : "bg-white text-[#3A2E31] ring-[#E4D3CC] hover:ring-[#B4786C]")}>
                    <input type="radio" name={key} value={o} checked={on} className="sr-only" onChange={() => setV((prev) => ({ ...prev, [key]: o }))} />
                    {t(`funnel.form.${key}_${o}`)}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div>
          <label className="flex items-start gap-3 text-sm text-[#3A2E31] cursor-pointer">
            <input id="f-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#5A1A2B]" aria-describedby="e-consent" />
            <span>{t("funnel.form.consent")}</span>
          </label>
          {errors.consent && <p id="e-consent" className="mt-1 text-sm text-[#B42318]">{errors.consent}</p>}
        </div>

        {errors.form && <p role="alert" className="rounded-xl bg-[#FBEAEA] px-4 py-3 text-sm text-[#8A2A2A]">{errors.form}</p>}

        <button type="submit" disabled={state === "sending"}
          className="w-full rounded-full bg-[#5A1A2B] px-6 py-4 text-lg font-semibold text-[#F7F1EE] transition hover:bg-[#4A1523] disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A46A]">
          {state === "sending" ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : t("funnel.form.submit")}
        </button>
        <p className="text-center text-xs text-[#7A6A6E]">{t("funnel.form.privacy")}</p>
      </form>
    </div>
  );
};

export default LeadForm;
