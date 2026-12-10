// Homepage: the three offers of the featured course (course / + PDF book /
// + book and one month of follow-up). Choosing one opens the course page with
// that offer selected.
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { OfferShowcase, type Offer } from "@/components/offers/OfferCards";

interface CourseLite { id: number; title: string; is_featured?: boolean; offers?: Offer[] }

export const useFeaturedCourse = () =>
  useQuery({
    queryKey: ["featured-course"],
    queryFn: async () => {
      const list: CourseLite[] = await fetch("/api/courses/").then((r) => (r.ok ? r.json() : []));
      return list.find((c) => c.is_featured) ?? list[0] ?? null;
    },
    staleTime: 300_000,
  });

const OffersSection = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: course } = useFeaturedCourse();
  if (!course?.offers?.length) return null;
  return (
    <section id="offers" className="py-20 md:py-28 bg-[#F2E8E4]/60">
      <div className="container">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl md:text-5xl font-display text-foreground">{t("offers.sectionTitle")}</h2>
          <p className="mt-4 text-muted-foreground text-lg">{t("offers.sectionHelp", { course: course.title })}</p>
        </div>
        <OfferShowcase offers={course.offers} cta={t("offers.choose")}
          onChoose={(key) => navigate(`/courses/${course.id}?offer=${key}`)} />
        <p className="mt-8 text-center text-sm text-muted-foreground">{t("offers.payNote")}</p>
      </div>
    </section>
  );
};

export default OffersSection;
