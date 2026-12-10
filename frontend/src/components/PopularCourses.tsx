import { useEffect, useState } from "react";
import { BookOpen, Video, ShoppingCart, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";

interface Course {
  offers?: { discounted_price: number }[];
  id: number;
  title: string;
  description: string;
  price_dzd: string;
  discounted_price?: number;
  cover_image: string | null;
  duration: string;
  category_details: { id: number; name: string } | null;
  videos?: { duration_seconds: number }[];
}

const formatPrice = (price: string | number) => Number(price).toLocaleString("fr-DZ");

const PopularCourses = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await fetch("/api/courses/");
        if (res.ok) {
          const data: Course[] = await res.json();
          setCourses(data.slice(0, 6));
        }
      } catch (err) {
        console.error("Failed to fetch courses", err);
      } finally {
        setLoading(false);
      }
    };
    fetchCourses();
  }, []);

  // Checkout (coupon, CCP / BaridiMob receipt) lives on the course page.
  const handleBuy = (e: React.MouseEvent, courseId: number) => {
    e.stopPropagation();
    if (!localStorage.getItem("access_token")) {
      toast({ title: t("home.courses.loginRequiredTitle"), description: t("home.courses.loginRequiredDesc") });
      navigate(`/login?next=${encodeURIComponent(`/courses/${courseId}`)}`);
      return;
    }
    navigate(`/courses/${courseId}`);
  };

  return (
    <section className="py-20 md:py-28">
      <div className="container">
        <div className="mb-12 max-w-2xl">
          <h2 className="text-3xl md:text-5xl font-semibold text-foreground">{t("home.courses.title")}</h2>
          <p className="text-lg text-muted-foreground mt-4">{t("home.courses.desc")}</p>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-card rounded-2xl overflow-hidden border border-border animate-pulse">
                <div className="h-48 bg-muted" />
                <div className="p-6 space-y-3">
                  <div className="h-4 bg-muted rounded w-1/3" />
                  <div className="h-5 bg-muted rounded w-3/4" />
                  <div className="h-4 bg-muted rounded w-1/2" />
                  <div className="h-8 bg-muted rounded w-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-20 bg-card rounded-2xl border border-border">
            <BookOpen className="h-12 w-12 text-primary/30 mx-auto mb-4" />
            <p className="text-xl font-medium text-muted-foreground">{t("home.courses.empty")}</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-8">
            {courses.map((course) => (
              <article
                key={course.id}
                className="group bg-card rounded-2xl overflow-hidden shadow-card hover:shadow-hover transition-shadow duration-300 border border-border flex flex-col cursor-pointer"
                onClick={() => navigate(`/courses/${course.id}`)}
              >
                <div className="relative h-48 gradient-primary flex items-center justify-center overflow-hidden border-b border-border">
                  {course.cover_image ? (
                    <img
                      src={course.cover_image.startsWith("http") ? course.cover_image : `${course.cover_image}`}
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <BookOpen className="h-16 w-16 text-primary-foreground/50 group-hover:scale-110 transition-transform duration-300" />
                  )}
                  {course.category_details && (
                    <Badge className="absolute top-3 start-3 rounded-full bg-background/90 backdrop-blur-md border border-border text-foreground font-medium text-xs shadow-sm">
                      {course.category_details.name}
                    </Badge>
                  )}
                  <div className="absolute inset-0 bg-primary/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                    <span className="flex items-center gap-2 text-white font-semibold text-sm">
                      <Eye className="h-5 w-5" /> {t("home.courses.viewProgram")}
                    </span>
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <h3 className="font-bold text-foreground text-lg mb-3 group-hover:text-primary transition-colors line-clamp-2">
                    {course.title}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-5 line-clamp-3 leading-relaxed flex-1">
                    {course.description}
                  </p>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground mb-5">
                    <span className="flex items-center gap-1.5 bg-secondary/50 px-2.5 py-1 rounded-md text-foreground">
                      <Video className="h-4 w-4 text-primary" />{course.videos?.length ?? 0} {t("home.courses.modules")}
                    </span>
                  </div>

                  <div className="flex items-end justify-between pt-5 border-t border-border mt-auto">
                    <div className="flex flex-col">
                      <span className="text-xs text-muted-foreground font-semibold mb-1">{(course.offers?.length ?? 0) > 1 ? t("offers.fromShort") : t("home.courses.priceLabel")}</span>
                      {course.discounted_price != null && course.discounted_price < Number(course.price_dzd) && (
                        <span className="text-xs text-muted-foreground line-through">{formatPrice(course.price_dzd)} DZD</span>
                      )}
                      <span className="text-2xl font-bold tracking-tight text-foreground">
                        {formatPrice(course.discounted_price ?? course.price_dzd)}{" "}
                        <span className="text-sm font-normal text-muted-foreground">DZD</span>
                      </span>
                    </div>
                    <Button
                      size="sm"
                      className="bg-cta text-cta-foreground hover:bg-cta/90 border-0 rounded-lg gap-2"
                      onClick={(e) => handleBuy(e, course.id)}
                    >
                      <ShoppingCart className="h-4 w-4" /> {t("home.courses.buy")}
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-10">
          <Button asChild variant="outline" size="lg" className="rounded-full font-semibold">
            <Link to="/courses">{t("home.courses.viewAll")}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default PopularCourses;
