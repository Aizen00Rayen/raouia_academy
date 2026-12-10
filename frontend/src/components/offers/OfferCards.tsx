// The three offers of a course (course / + PDF book / + book and one month of
// follow-up). "showcase" = three cards for the homepage and the funnel;
// "picker" = a compact radio list for the course page's purchase card.
import { useTranslation } from "react-i18next";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export type OfferKey = "course" | "book" | "coaching";

export interface Offer {
  key: OfferKey;
  price: number;
  discounted_price: number;
  includes_book: boolean;
  includes_coaching: boolean;
  coaching_days: number;
}

export const OFFER_RANK: Record<OfferKey, number> = { course: 0, book: 1, coaching: 2 };

export const useMoney = () => {
  const { i18n } = useTranslation();
  return (n: number) => `⁦${Math.round(n).toLocaleString(i18n.language === "ar" ? "ar-DZ" : "fr-DZ")} DA⁩`;
};

const Features = ({ offer, tone }: { offer: Offer; tone: "light" | "dark" }) => {
  const { t } = useTranslation();
  const rows = [
    { on: true, text: t("offers.features.lessons") },
    { on: offer.includes_book, text: t("offers.features.book") },
    { on: offer.includes_coaching, text: t("offers.features.coaching", { days: offer.coaching_days }) },
  ];
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.text} className={cn("flex items-start gap-2.5 text-[0.95rem] leading-snug", !r.on && "opacity-45")}>
          {r.on
            ? <Check className={cn("mt-0.5 h-4 w-4 shrink-0", tone === "dark" ? "text-[#C9A46A]" : "text-[#5A1A2B]")} aria-hidden="true" />
            : <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>{r.text}{!r.on && <span className="sr-only"> ({t("offers.notIncluded")})</span>}</span>
        </li>
      ))}
    </ul>
  );
};

/** Three cards. The middle offer (with the book) is the one most students take. */
export const OfferShowcase = ({ offers, cta, onChoose }: {
  offers: Offer[]; cta: string; onChoose: (key: OfferKey) => void;
}) => {
  const { t } = useTranslation();
  const money = useMoney();
  return (
    <div className={cn("grid gap-4 sm:gap-5 items-stretch", offers.length === 3 ? "md:grid-cols-3" : offers.length === 2 ? "md:grid-cols-2 max-w-3xl mx-auto" : "max-w-md mx-auto")}>
      {offers.map((o) => {
        const star = o.key === "book" && offers.length > 1;
        return (
          <article key={o.key}
            className={cn("relative flex flex-col rounded-[1.75rem] p-6 sm:p-7",
              star ? "bg-[#4A1523] text-[#F7F1EE] shadow-[0_30px_70px_-35px_rgba(74,21,35,0.8)] md:-translate-y-3" : "bg-white text-[#141012] ring-1 ring-[#EADDD7]")}>
            {star && (
              <span className="absolute -top-3 start-6 rounded-full bg-[#C9A46A] px-3 py-1 text-xs font-semibold text-[#141012]">{t("offers.popular")}</span>
            )}
            <h3 className="font-display text-2xl leading-snug">{t(`offers.name.${o.key}`)}</h3>
            <p className={cn("mt-1 text-sm", star ? "text-[#F3E4DE]/75" : "text-[#7A6A6E]")}>{t(`offers.tagline.${o.key}`)}</p>
            <div className="mt-5 flex flex-wrap items-baseline gap-x-3">
              <span className="font-display text-4xl">{money(o.discounted_price)}</span>
              {o.price > o.discounted_price && (
                <span className={cn("text-base line-through", star ? "text-[#F3E4DE]/55" : "text-[#9A8F92]")}>{money(o.price)}</span>
              )}
            </div>
            <div className={cn("my-6 h-px", star ? "bg-white/15" : "bg-[#F0E4DF]")} />
            <Features offer={o} tone={star ? "dark" : "light"} />
            <button type="button" onClick={() => onChoose(o.key)}
              className={cn("mt-7 w-full rounded-full px-5 py-3.5 font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A46A]",
                star ? "bg-[#F7F1EE] text-[#5A1A2B] hover:bg-white" : "bg-[#5A1A2B] text-[#F7F1EE] hover:bg-[#4A1523]")}>
              {cta}
            </button>
          </article>
        );
      })}
    </div>
  );
};

/** Radio list for the purchase card. Offers below what the student owns are hidden;
 *  above it, the price shown is what an upgrade costs (the difference). */
export const OfferPicker = ({ offers, value, onChange, owned }: {
  offers: Offer[]; value: OfferKey; onChange: (key: OfferKey) => void; owned?: OfferKey | null;
}) => {
  const { t } = useTranslation();
  const money = useMoney();
  const ownedPrice = owned ? offers.find((o) => o.key === owned)?.discounted_price ?? 0 : 0;
  const visible = owned ? offers.filter((o) => OFFER_RANK[o.key] > OFFER_RANK[owned]) : offers;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold">{owned ? t("offers.upgradeTitle") : t("offers.pickTitle")}</legend>
      {visible.map((o) => {
        const on = value === o.key;
        const price = owned ? Math.max(1000, o.discounted_price - ownedPrice) : o.discounted_price;
        return (
          <label key={o.key} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl p-3 ring-1 transition-colors focus-within:ring-2 focus-within:ring-ring",
            on ? "bg-[#F7F1EE] ring-[#5A1A2B]" : "ring-border hover:bg-muted/50")}>
            <input type="radio" name="offer" value={o.key} checked={on} onChange={() => onChange(o.key)} className="mt-1 h-4 w-4 accent-[#5A1A2B]" />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{t(`offers.name.${o.key}`)}</span>
                <span className="whitespace-nowrap font-semibold text-[#5A1A2B]">{owned ? `+${money(price)}` : money(price)}</span>
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{t(`offers.tagline.${o.key}`)}</span>
            </span>
          </label>
        );
      })}
      {owned && <p className="text-xs text-muted-foreground">{t("offers.upgradeHint")}</p>}
    </fieldset>
  );
};
