import { useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, Video, ShoppingCart, Loader2, Eye, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Course } from "@/pages/Courses";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { priceInfo } from "@/lib/price";
import { useTranslation } from "react-i18next";

interface CoursesGridProps {
  courses: Course[];
  loading: boolean;
}

const formatPrice = (price: number) => price.toLocaleString("fr-DZ");

const CoursesGrid = ({ courses, loading }: CoursesGridProps) => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { t } = useTranslation();

  if (loading) {
    return <div className="text-center py-20 text-muted-foreground">{t("coursesPage.grid.loading")}</div>;
  }

  if (courses.length === 0) {
    return (
      <div className="text-center py-20 bg-card rounded-2xl border border-border">
        <p className="text-xl font-medium text-muted-foreground mb-2">{t("coursesPage.grid.emptyTitle")}</p>
        <p className="text-sm text-muted-foreground">{t("coursesPage.grid.emptyDesc")}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
      {courses.map((course, i) => {
        const { hasDiscount, percent: discountPct } = priceInfo(course);
        const originalPrice = parseFloat(course.price_dzd as any);
        const finalPrice = course.discounted_price ?? originalPrice;

        return (
          <motion.article
            key={course.id}
            className="group bg-card rounded-2xl overflow-hidden border border-border shadow-card hover:shadow-hover transition-all duration-300 hover:-translate-y-1 flex flex-col cursor-pointer"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05, duration: 0.4 }}
            onClick={() => navigate(`/courses/${course.id}`)}
          >
            {/* Cover image */}
            <div className="relative h-44 bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center border-b border-border overflow-hidden">
              {course.cover_image ? (
                <img
                  src={course.cover_image.startsWith("http") ? course.cover_image : `${course.cover_image}`}
                  alt={course.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <BookOpen className="h-16 w-16 text-primary/40 group-hover:scale-110 transition-transform duration-300" />
              )}
              <Badge className="absolute top-3 left-3 rounded-full bg-background/90 backdrop-blur-md border border-border text-foreground font-medium text-xs shadow-sm">
                {course.category_details?.name || t("coursesPage.grid.general")}
              </Badge>
              {hasDiscount && (
                <div className="absolute top-3 right-3 flex items-center gap-1 bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-lg animate-pulse">
                  <Flame className="h-3 w-3" /> -{discountPct}%
                </div>
              )}
              {/* Hover overlay */}
              <div className="absolute inset-0 bg-primary/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                <span className="flex items-center gap-2 text-white font-semibold text-sm">
                  <Eye className="h-5 w-5" /> {t("coursesPage.grid.viewProgram")}
                </span>
              </div>
            </div>

            <div className="p-6 flex-1 flex flex-col">
              <h3 className="font-bold text-foreground text-xl mb-3 group-hover:text-primary transition-colors line-clamp-2">
                {course.title}
              </h3>
              <p className="text-sm text-muted-foreground mb-5 line-clamp-3 leading-relaxed flex-1">
                {course.description}
              </p>
              <div className="flex items-center gap-3 text-sm mb-6 font-medium">
                <span className="flex items-center gap-1.5 bg-secondary/50 px-2.5 py-1 rounded-md text-foreground">
                  <Video className="h-4 w-4 text-primary" /> {course.videos?.length || 0} {t("coursesPage.grid.modules")}
                </span>
              </div>

              <div className="flex flex-col gap-4 pt-5 border-t border-border mt-auto">
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground uppercase font-semibold tracking-wider mb-1">{(course.offers?.length ?? 0) > 1 ? t("offers.fromShort") : t("coursesPage.grid.priceLabel")}</span>
                  {hasDiscount ? (
                    <div>
                      <span className="text-sm line-through text-muted-foreground mr-2">{formatPrice(originalPrice)} DZD</span>
                      <span className="text-2xl font-bold tracking-tight text-red-500">
                        {formatPrice(finalPrice)} <span className="text-sm font-normal text-muted-foreground">DZD</span>
                      </span>
                    </div>
                  ) : (
                    <span className="text-2xl font-bold tracking-tight text-foreground">
                      {formatPrice(originalPrice)} <span className="text-sm font-normal text-muted-foreground">DZD</span>
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 flex-1"
                    onClick={(e) => { e.stopPropagation(); navigate(`/courses/${course.id}`); }}
                  >
                    <Eye className="h-4 w-4" /> {t("coursesPage.grid.program")}
                  </Button>
                  <Button
                    onClick={(e) => { e.stopPropagation(); navigate(`/courses/${course.id}`); }}
                    size="sm"
                    className="bg-cta text-cta-foreground hover:bg-cta/90 border-0 shadow-sm hover:shadow-md transition-shadow gap-2 flex-1"
                  >
                    <ShoppingCart className="h-4 w-4" /> {t("coursesPage.grid.buy")}
                  </Button>
                </div>
              </div>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
};

export default CoursesGrid;
