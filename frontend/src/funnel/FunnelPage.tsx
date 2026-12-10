// Sales page for Raouia's course, served on funnel.<domain> (and /funnel).
// One job: get the visitor's phone number so a confirmatrice can call her.
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Award, BookOpen, Clock, Crown, FileText, Heart, Infinity as InfinityIcon, MessageCircleHeart, Play, Sparkles, Star } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { setLanguage } from "@/i18n";
import { cn } from "@/lib/utils";
import { track } from "@/lib/pixel";
import { BRAND } from "@/config/brand";
import { LESSONS, REVIEW_IMAGES, TOTAL_MINUTES, type Lang } from "@/content/course";
import heroImage from "@/assets/brand/hero-lesson.jpg";
import guideCover from "@/assets/brand/guide-cover.jpg";
import mark from "@/assets/brand/raouia-mark.png";
import LeadForm from "./LeadForm";
import { OfferShowcase, type Offer, type OfferKey } from "@/components/offers/OfferCards";

interface CourseLite {
  id: number; title: string; discounted_price: number; price_dzd: string; is_featured?: boolean; offers?: Offer[];
  videos?: { id: number; title: string; is_free_preview: boolean; stream_url: string }[];
}

const FAQ = ["beginners", "content", "payment", "access", "certificate", "teacher"] as const;
const goToForm = () => document.getElementById("form")?.scrollIntoView({ behavior: "smooth", block: "start" });

const FunnelPage = () => {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language === "fr" ? "fr" : "ar") as Lang;
  const money = (n: number) => `⁦${Math.round(n).toLocaleString(lang === "ar" ? "ar-DZ" : "fr-DZ")} DA⁩`;
  const [stickyVisible, setStickyVisible] = useState(false);
  const course = useQuery({
    queryKey: ["funnel", "course"],
    queryFn: async () => {
      const list: CourseLite[] = await fetch("/api/courses/").then((r) => (r.ok ? r.json() : []));
      if (!list.length) return null;
      const pick = list.find((c) => c.is_featured) ?? list[0];
      const detail = await fetch(`/api/courses/${pick.id}/`).then((r) => (r.ok ? r.json() : pick));
      return detail as CourseLite;
    },
    staleTime: 300_000,
  });
  const preview = course.data?.videos?.find((v) => v.is_free_preview);
  const offers = course.data?.offers ?? [];
  const price = offers[0]?.discounted_price ?? course.data?.discounted_price;
  const [offer, setOffer] = useState<OfferKey | "">("");
  // Straight to the form card, where the chosen offer is now ticked.
  const chooseOffer = (key: OfferKey) => {
    setOffer(key);
    document.getElementById("lead-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    document.title = t("funnel.meta.title");
    track("ViewContent", { content_name: "funnel" });
    const onScroll = () => {
      const form = document.getElementById("form")?.getBoundingClientRect();
      setStickyVisible(window.scrollY > 600 && !(form && form.top < window.innerHeight && form.bottom > 0));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [t]);

  const included = [
    { icon: BookOpen, key: "lessons" }, { icon: FileText, key: "guide" }, { icon: Award, key: "certificate" },
    { icon: MessageCircleHeart, key: "support" }, { icon: InfinityIcon, key: "access" },
  ];
  const forWhom = [{ icon: Sparkles, key: "beginner" }, { icon: Crown, key: "pro" }, { icon: Heart, key: "self" }];

  return (
    <div className="min-h-screen bg-[#F7F1EE] text-[#141012]">
      {/* Top bar: no menu, nothing to leave the page for. */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 sm:px-10 py-5">
        <span className="flex items-center gap-2.5">
          <img src={mark} alt="" className="h-9 w-9 rounded-full bg-[#F7F1EE] p-1 object-contain" />
          <span className="font-display text-lg text-white drop-shadow">Raouia Academy</span>
        </span>
        <button type="button" onClick={() => setLanguage(lang === "ar" ? "fr" : "ar")}
          className="rounded-full bg-white/15 px-3.5 py-1.5 text-sm text-white backdrop-blur hover:bg-white/25">{lang === "ar" ? "FR" : "عربي"}</button>
      </header>

      {/* Hero */}
      <section className="relative isolate min-h-[92svh] overflow-hidden">
        <img src={heroImage} alt={t("funnel.hero.imageAlt")} className="absolute inset-0 -z-10 h-full w-full object-cover object-[60%_30%]" fetchPriority="high" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(20,16,18,0.55)_0%,rgba(42,13,21,0.35)_35%,rgba(42,13,21,0.92)_78%,#2A0D15_100%)]" />
        <div className="mx-auto flex min-h-[92svh] max-w-6xl flex-col justify-end px-5 sm:px-10 pb-12 pt-28">
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-[#C9A46A] px-3.5 py-1.5 text-sm font-medium text-[#141012]">
            <Star className="h-4 w-4 fill-current" aria-hidden="true" />{t("funnel.hero.badge")}
          </p>
          <h1 className="mt-5 font-display text-white text-[clamp(2.6rem,8vw,5.6rem)] leading-[1.02] max-w-[14ch]">{t("funnel.hero.title")}</h1>
          <p className="mt-5 max-w-[46ch] text-lg sm:text-xl leading-relaxed text-[#F3E4DE]">{t("funnel.hero.text")}</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button type="button" onClick={goToForm}
              className="rounded-full bg-[#F7F1EE] px-8 py-4 text-lg font-semibold text-[#5A1A2B] shadow-lg hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A46A]">
              {t("funnel.cta")}
            </button>
            <p className="text-sm text-[#F3E4DE]/85 max-w-[22ch]">{t("funnel.hero.ctaNote")}</p>
          </div>
          <dl className="mt-12 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-white max-w-2xl">
            {[[BRAND.proof.followers, t("funnel.proof.followers")], [BRAND.proof.students, t("funnel.proof.students")],
              [`${LESSONS.length}`, t("funnel.proof.lessons", { hours: Math.round(TOTAL_MINUTES / 60) })]].map(([n, l]) => (
              <div key={l}><dt className="sr-only">{l}</dt><dd><span className="block font-display text-3xl sm:text-4xl" dir="ltr">{n}</span><span className="mt-1 block text-sm text-[#F3E4DE]/80">{l}</span></dd></div>
            ))}
          </dl>
        </div>
      </section>

      {/* Free preview */}
      {preview && (
        <section className="bg-[#2A0D15] px-5 sm:px-10 pb-16">
          <div className="mx-auto max-w-4xl">
            <p className="flex items-center gap-2 text-[#C9A46A]"><Play className="h-4 w-4 fill-current" aria-hidden="true" />{t("funnel.preview.label")}</p>
            <h2 className="mt-2 font-display text-3xl text-white">{preview.title}</h2>
            <video src={preview.stream_url} controls playsInline preload="metadata" className="mt-5 w-full rounded-[1.5rem] bg-black aspect-video" />
          </div>
        </section>
      )}

      {/* For whom */}
      <section className="px-5 sm:px-10 py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-[clamp(2rem,4.5vw,3.2rem)] leading-tight max-w-[20ch]">{t("funnel.whom.title")}</h2>
          <div className="mt-10 grid md:grid-cols-3 gap-5">
            {forWhom.map(({ icon: Icon, key }) => (
              <div key={key} className="rounded-[1.75rem] bg-white p-7 ring-1 ring-[#EADDD7]">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-[#F3E7E2] text-[#5A1A2B]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="mt-5 font-display text-2xl">{t(`funnel.whom.${key}.title`)}</h3>
                <p className="mt-2 leading-relaxed text-[#5E4F53]">{t(`funnel.whom.${key}.text`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Programme */}
      <section className="bg-white px-5 sm:px-10 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">{t("home.lessons.title")}</h2>
            <p className="flex items-center gap-2 text-[#5E4F53]"><Clock className="h-4 w-4" aria-hidden="true" />{t("funnel.programme.total", { count: LESSONS.length, hours: Math.round(TOTAL_MINUTES / 60) })}</p>
          </div>
          <ol className="mt-10 grid sm:grid-cols-2 gap-x-8 gap-y-6">
            {LESSONS.map((l) => (
              <li key={l.number} className="flex gap-4">
                <img src={l.image} alt="" loading="lazy" className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 rounded-2xl object-cover" />
                <div className="min-w-0">
                  <p className="text-sm text-[#B4786C]">{t("home.lessons.lessonLabel", { n: l.number })} · <span dir="ltr">{l.duration}</span></p>
                  <p className="mt-1 leading-snug">{l.title[lang]}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What's included */}
      <section className="px-5 sm:px-10 py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1fr_22rem]">
          <div>
            <h2 className="font-display text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">{t("home.included.title")}</h2>
            <ul className="mt-8 space-y-6">
              {included.map(({ icon: Icon, key }) => (
                <li key={key} className="flex gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#5A1A2B] text-[#F7F1EE]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <div><p className="font-display text-xl">{t(`home.included.items.${key}.title`)}</p><p className="mt-1 leading-relaxed text-[#5E4F53] max-w-[60ch]">{t(`home.included.items.${key}.desc`)}</p></div>
                </li>
              ))}
            </ul>
          </div>
          <img src={guideCover} alt={t("home.included.guideAlt")} loading="lazy" className="w-full max-w-[22rem] mx-auto rounded-[1.5rem] shadow-[0_30px_70px_-35px_rgba(74,21,35,0.6)] rotate-[-2deg]" />
        </div>
      </section>

      {/* Reviews */}
      <section className="bg-[#2A0D15] px-5 sm:px-10 py-20 text-white">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-[clamp(2rem,4.5vw,3.2rem)] leading-tight">{t("home.voices.title")}</h2>
          <p className="mt-3 text-[#E9CFC6]/80">{t("home.voices.desc")}</p>
          <div className="mt-10 columns-2 md:columns-3 gap-4 [&>img]:mb-4">
            {REVIEW_IMAGES.map((src, i) => (
              <img key={src} src={src} alt={t("home.voices.imageAlt", { n: i + 1 })} loading="lazy" className="w-full break-inside-avoid rounded-2xl" />
            ))}
          </div>
        </div>
      </section>

      {/* The offers */}
      {offers.length > 0 && (
        <section id="offers" className="bg-[#F2E8E4]/70 px-5 sm:px-10 py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-display text-[clamp(2rem,4.5vw,3.2rem)] leading-tight text-center">{t("offers.sectionTitle")}</h2>
            <p className="mt-3 text-center text-[#5E4F53] max-w-[56ch] mx-auto">{t("funnel.offers.help")}</p>
            <div className="mt-12"><OfferShowcase offers={offers} cta={t("funnel.offers.cta")} onChoose={chooseOffer} /></div>
          </div>
        </section>
      )}

      {/* Steps + form */}
      <section id="form" className="scroll-mt-6 px-5 sm:px-10 py-20">
        <div className="mx-auto grid max-w-6xl items-start gap-12 lg:grid-cols-2">
          <div className="lg:sticky lg:top-10">
            <h2 className="font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.05]">{t("funnel.offer.title")}</h2>
            <p className="mt-4 text-lg leading-relaxed text-[#5E4F53] max-w-[44ch]">{t("funnel.offer.text")}</p>
            <ol className="mt-8 space-y-4">
              {[1, 2, 3].map((n) => (
                <li key={n} className="flex gap-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full ring-1 ring-[#C9A46A] font-display text-lg text-[#5A1A2B]">{n}</span>
                  <p className="pt-1 leading-relaxed">{t(`funnel.offer.step${n}`)}</p>
                </li>
              ))}
            </ol>
          </div>
          <LeadForm courseId={course.data?.id} offers={offers} offer={offer} onOfferChange={setOffer} />
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-white px-5 sm:px-10 py-20">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-display text-[clamp(2rem,4.5vw,3rem)] text-center">{t("faq.title")}</h2>
          <Accordion type="single" collapsible className="mt-10">
            {FAQ.map((k) => (
              <AccordionItem key={k} value={k} className="border-[#EADDD7]">
                <AccordionTrigger className="text-start text-lg font-medium hover:no-underline">{t(`faq.${k}.q`)}</AccordionTrigger>
                <AccordionContent className="text-base leading-relaxed text-[#5E4F53]">{t(`faq.${k}.a`)}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <div className="mt-12 text-center">
            <button type="button" onClick={goToForm} className="rounded-full bg-[#5A1A2B] px-8 py-4 text-lg font-semibold text-[#F7F1EE] hover:bg-[#4A1523]">{t("funnel.cta")}</button>
          </div>
        </div>
      </section>

      <footer className="px-5 sm:px-10 py-10 text-center text-sm text-[#7A6A6E]">
        <p>© {new Date().getFullYear()} Raouia Academy · <a href={`mailto:${BRAND.contact.email}`} className="underline underline-offset-4">{BRAND.contact.email}</a></p>
        <p className="mt-2"><a href={`${BRAND.url}/confidentialite`} className="underline underline-offset-4">{t("funnel.footer.privacy")}</a></p>
      </footer>

      {/* Sticky call to action on phones */}
      <div className={cn("fixed inset-x-0 bottom-0 z-30 p-3 transition-transform duration-300 lg:hidden", stickyVisible ? "translate-y-0" : "translate-y-full")} aria-hidden={!stickyVisible}>
        <button type="button" onClick={goToForm} tabIndex={stickyVisible ? 0 : -1}
          className="w-full rounded-full bg-[#5A1A2B] px-6 py-4 text-lg font-semibold text-[#F7F1EE] shadow-[0_12px_30px_-10px_rgba(42,13,21,0.7)]">
          {t("funnel.cta")}{price ? ` · ${t("offers.fromShort")} ${money(price)}` : ""}
        </button>
      </div>
    </div>
  );
};

export default FunnelPage;
