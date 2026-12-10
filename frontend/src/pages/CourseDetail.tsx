import { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
    Lock, Video, BookOpen, ShoppingCart, Loader2,
    CheckCircle2, GraduationCap, Tag, PlayCircle, ChevronLeft, Flame, Ticket, X,
    MapPin, ChevronDown, ShieldCheck, Clock
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Course } from "@/pages/Courses";
import CourseFaq from "@/components/courses/CourseFaq";
import { OfferPicker, OFFER_RANK, type OfferKey } from "@/components/offers/OfferCards";
import CheckoutDialog from "@/components/courses/CheckoutDialog";
import { track } from "@/lib/pixel";
import { BRAND } from "@/config/brand";
import { useTranslation } from "react-i18next";

const WILAYAS = [
    '1- Adrar', '2- Chlef', '3- Laghouat', '4- Oum El Bouaghi', '5- Batna', '6- Béjaïa',
    '7- Biskra', '8- Béchar', '9- Blida', '10- Bouira', '11- Tamanrasset', '12- Tébessa',
    '13- Tlemcen', '14- Tiaret', '15- Tizi Ouzou', '16- Alger', '17- Djelfa', '18- Jijel',
    '19- Sétif', '20- Saïda', '21- Skikda', '22- Sidi Bel Abbès', '23- Annaba', '24- Guelma',
    '25- Constantine', '26- Médéa', '27- Mostaganem', "28- M'Sila", '29- Mascara', '30- Ouargla',
    '31- Oran', '32- El Bayadh', '33- Illizi', '34- Bordj Bou Arreridj', '35- Boumerdès',
    '36- El Tarf', '37- Tindouf', '38- Tissemsilt', '39- El Oued', '40- Khenchela',
    '41- Souk Ahras', '42- Tipaza', '43- Mila', '44- Aïn Defla', '45- Naâma',
    '46- Aïn Témouchent', '47- Ghardaïa', '48- Relizane', '49- Timimoun',
    '50- Bordj Badji Mokhtar', '51- Ouled Djellal', '52- Béni Abbès', '53- In Salah',
    '54- In Guezzam', '55- Touggourt', '56- Djanet', '57- El Meghaier', '58- El Menia'
];

const formatDuration = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m} min`;
};

const formatPrice = (price: number | string) => parseFloat(String(price)).toLocaleString("fr-DZ");

const CourseDetail = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { toast } = useToast();
    const { t } = useTranslation();

    const [course, setCourse] = useState<Course | null>(null);
    const [loading, setLoading] = useState(true);
    const [checkoutOpen, setCheckoutOpen] = useState(false);
    // An order of this course is waiting for its receipt to be checked.
    const [pendingOrder, setPendingOrder] = useState(false);
    const [isEnrolled, setIsEnrolled] = useState(false);
    // Offers: what the student owns (if enrolled) and what she is choosing now.
    const [searchParams] = useSearchParams();
    const [ownedOffer, setOwnedOffer] = useState<OfferKey | null>(null);
    const [selectedOffer, setSelectedOffer] = useState<OfferKey>(() => {
        const o = searchParams.get("offer");
        return o === "book" || o === "coaching" ? o : "course";
    });
    const [couponCode, setCouponCode] = useState("");
    const [couponError, setCouponError] = useState("");
    const [couponData, setCouponData] = useState<{
        discount_percent: number;
        discounted_price: number;
        original_price: number;
        savings: number;
        description: string;
    } | null>(null);
    const [couponLoading, setCouponLoading] = useState(false);

    useEffect(() => { if (course) document.title = `${course.title} — ${BRAND.name}`; }, [course]);
    useEffect(() => {
        if (course) track("ViewContent", { content_ids: [String(course.id)], content_type: "product", content_name: course.title, value: Number(course.discounted_price ?? course.price_dzd), currency: "DZD" });
    }, [course?.id]);  // eslint-disable-line react-hooks/exhaustive-deps

    // Show a compact buy bar once the purchase card has scrolled out of view.
    const [buyCardEl, setBuyCardEl] = useState<HTMLDivElement | null>(null);
    const [showBuyBar, setShowBuyBar] = useState(false);
    useEffect(() => {
        if (!buyCardEl || typeof IntersectionObserver === "undefined") return;
        // Visible while the purchase card is off-screen, hidden once the footer
        // is reached (so it never covers the footer's last lines).
        let cardVisible = true;
        let footerVisible = false;
        const update = () => setShowBuyBar(!cardVisible && !footerVisible);
        const cardIo = new IntersectionObserver(([e]) => { cardVisible = e.isIntersecting; update(); }, { rootMargin: "-80px 0px 0px 0px" });
        const footerIo = new IntersectionObserver(([e]) => { footerVisible = e.isIntersecting; update(); });
        cardIo.observe(buyCardEl);
        const footer = document.querySelector("footer");
        if (footer) footerIo.observe(footer);
        return () => { cardIo.disconnect(); footerIo.disconnect(); };
    }, [buyCardEl]);
    const token = localStorage.getItem("access_token");

    useEffect(() => {
        if (!id) return;
        fetchCourse();
        if (token) { checkEnrollment(); checkPendingOrder(); }
    }, [id]);

    const fetchCourse = async () => {
        try {
            const headers: Record<string, string> = {};
            if (token) headers["Authorization"] = `Bearer ${token}`;

            const res = await fetch(`/api/courses/${id}/`, { headers });
            if (res.ok) {
                setCourse(await res.json());
            } else if (res.status === 401 && token) {
                // If token is invalid/expired, try fetching anonymously
                const retryRes = await fetch(`/api/courses/${id}/`);
                if (retryRes.ok) setCourse(await retryRes.json());
                else navigate("/courses");
            } else {
                navigate("/courses");
            }
        } catch {
            navigate("/courses");
        } finally {
            setLoading(false);
        }
    };

    const checkEnrollment = async () => {
        try {
            const res = await fetch("/api/enrollments/mine/", {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const enrollments = await res.json();
                const mine = enrollments.find(
                    (e: any) => e.course_details?.id === parseInt(id!) && e.is_approved
                );
                setIsEnrolled(!!mine);
                setOwnedOffer(mine ? ((mine.offer as OfferKey) || "course") : null);
            }
        } catch { }
    };

    const handleBuy = () => {
        if (!token) {
            toast({ title: t("courseDetail.loginRequiredTitle"), description: t("courseDetail.loginRequiredDesc") });
            navigate(`/login?next=${encodeURIComponent(`/courses/${id}`)}`);
            return;
        }
        setCheckoutOpen(true);
        if (course) track("InitiateCheckout", { content_ids: [String(course.id)], content_category: selectedOffer, value: Number(couponData?.discounted_price ?? course.discounted_price ?? course.price_dzd), currency: "DZD" });
    };

    const checkPendingOrder = async () => {
        try {
            const res = await fetch("/api/payment/my-payments/", { headers: { Authorization: `Bearer ${token}` } });
            if (!res.ok) return;
            const rows: { item_type: string; item_id: number; status: string }[] = await res.json();
            setPendingOrder(rows.some((r) => r.item_type === "course" && r.item_id === parseInt(id!) && r.status === "pending"));
        } catch { /* the buy button simply stays available */ }
    };

    const validateCoupon = async () => {
        if (!couponCode.trim() || !course) return;
        const originalPrice = course.discounted_price ?? parseFloat(course.price_dzd);
        setCouponLoading(true);
        setCouponError("");
        setCouponData(null);
        try {
            const res = await fetch("/api/payment/validate-coupon/", {
                method: "POST",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                body: JSON.stringify({ coupon_code: couponCode.toUpperCase(), item_type: "course", item_id: course?.id, offer: currentOffer?.key ?? "course", original_price: originalPrice }),
            });
            const data = await res.json();
            if (res.ok) {
                setCouponData(data);
            } else {
                setCouponError(data.error || t("courseDetail.couponInvalid"));
            }
        } catch {
            setCouponError(t("courseDetail.couponNetworkError"));
        } finally {
            setCouponLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-background flex flex-col">
                <Navbar />
                <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center pt-20">
                    <Loader2 className="h-10 w-10 animate-spin text-primary" />
                </main>
            </div>
        );
    }

    if (!course) return null;

    const offers = course.offers ?? [];
    const upgrades = ownedOffer ? offers.filter((o) => OFFER_RANK[o.key] > OFFER_RANK[ownedOffer]) : offers;
    const currentOffer = upgrades.find((o) => o.key === selectedOffer) ?? upgrades[0];
    const ownedPrice = ownedOffer ? offers.find((o) => o.key === ownedOffer)?.discounted_price ?? 0 : 0;
    // What she pays now: the offer's price (coupon included), or the difference for an upgrade.
    const toPay = currentOffer
        ? (ownedOffer ? Math.max(1000, currentOffer.discounted_price - ownedPrice) : (couponData?.discounted_price ?? currentOffer.discounted_price))
        : Number(couponData?.discounted_price ?? course.discounted_price ?? course.price_dzd);
    const canBuy = !isEnrolled || upgrades.length > 0;

    const sortedVideos = [...(course.videos ?? [])].sort((a, b) => a.order - b.order);
    const previewVideo = sortedVideos.find((v: any) => v.is_free_preview);

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />
            <main className="flex-1 pt-20">

                {/* ── Hero ── */}
                <section className="relative py-12 md:py-16 bg-gradient-to-br from-background via-card to-background border-b border-border overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-accent/5 pointer-events-none" />
                    <div className="container max-w-6xl mx-auto px-4">
                        <button
                            onClick={() => navigate("/courses")}
                            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6 transition-colors"
                        >
                            <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" /> {t("courseDetail.back")}
                        </button>

                        <div className="flex flex-col lg:flex-row gap-10 items-start">
                            {/* Left: info */}
                            <div className="flex-1 min-w-0">
                                {course.category_details && (
                                    <Badge className="mb-4 rounded-full bg-primary/10 text-primary border-primary/20">
                                        <Tag className="h-3 w-3 mr-1" /> {course.category_details.name}
                                    </Badge>
                                )}
                                <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4 leading-tight">
                                    {course.title}
                                </h1>
                                <p className="text-muted-foreground text-lg leading-relaxed mb-6">
                                    {course.description}
                                </p>

                                {/* Meta pills */}
                                <div className="flex flex-wrap gap-3 mb-6 text-sm">
                                    <span className="flex items-center gap-2 bg-card border border-border px-3 py-1.5 rounded-full">
                                        <Video className="h-4 w-4 text-primary" />
                                        {sortedVideos.length} {t("courseDetail.modules")}
                                    </span>
                                    {course.teacher_details && (
                                        <span className="flex items-center gap-2 bg-card border border-border px-3 py-1.5 rounded-full">
                                            <GraduationCap className="h-4 w-4 text-green-500" />
                                            {course.teacher_details.name}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Right: sticky purchase card */}
                            <div className="w-full lg:w-80 shrink-0">
                                <div ref={setBuyCardEl} className="bg-card border border-border rounded-2xl overflow-hidden shadow-lg">
                                    {/* Course cover */}
                                    <div className="h-44 bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center overflow-hidden">
                                        {course.cover_image ? (
                                            <img
                                                src={course.cover_image.startsWith("http") ? course.cover_image : `${course.cover_image}`}
                                                alt={course.title}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <BookOpen className="h-16 w-16 text-primary/30" />
                                        )}
                                    </div>
                                    <div className="p-6">
                                        {offers.length > 0 && canBuy && (
                                            <div className="mb-5">
                                                <OfferPicker offers={offers} owned={ownedOffer} value={currentOffer?.key ?? "course"}
                                                    onChange={(k) => { setSelectedOffer(k); setCouponData(null); setCouponCode(""); setCouponError(""); }} />
                                            </div>
                                        )}
                                        {canBuy && (
                                            <div className="text-3xl font-bold mb-1">
                                                {!ownedOffer && (couponData || (currentOffer && currentOffer.price > currentOffer.discounted_price)) && (
                                                    <span className="text-lg line-through text-muted-foreground me-2">
                                                        {formatPrice(couponData ? couponData.original_price : currentOffer!.price)} DZD
                                                    </span>
                                                )}
                                                <span className={couponData ? "text-red-500" : ""}>{formatPrice(toPay)}</span>
                                                <span className="text-base font-normal text-muted-foreground ms-1">DZD</span>
                                            </div>
                                        )}
                                        {couponData && (
                                            <div className="flex items-center justify-between bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2 mb-3">
                                                <div>
                                                    <p className="text-xs font-semibold text-green-600">{t("courseDetail.couponApplied")} ✓</p>
                                                    <p className="text-xs text-muted-foreground">-{couponData.discount_percent}% • {t("courseDetail.savings")}: {formatPrice(couponData.savings)} DZD</p>
                                                </div>
                                                <button onClick={() => { setCouponData(null); setCouponCode(""); }} className="text-muted-foreground hover:text-red-500" aria-label={t("courseDetail.removeCoupon", { defaultValue: "×" })}>
                                                    <X className="h-4 w-4" />
                                                </button>
                                            </div>
                                        )}

                                        {/* Coupon input (not for upgrades, which pay the difference) */}
                                        {!isEnrolled && !couponData && (
                                            <div className="flex gap-2 mb-4">
                                                <Input
                                                    placeholder={t("courseDetail.couponPlaceholder")}
                                                    value={couponCode}
                                                    onChange={e => { setCouponCode(e.target.value.toUpperCase()); setCouponError(""); }}
                                                    onKeyDown={e => e.key === "Enter" && validateCoupon()}
                                                    className="h-9 text-sm font-mono uppercase"
                                                />
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="shrink-0 gap-1.5 h-9"
                                                    onClick={validateCoupon}
                                                    disabled={couponLoading || !couponCode.trim()}
                                                >
                                                    {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ticket className="h-4 w-4" />}
                                                    {t("courseDetail.apply")}
                                                </Button>
                                            </div>
                                        )}
                                        {couponError && <p className="text-xs text-red-500 mb-3">{couponError}</p>}

                                        {isEnrolled && (
                                            <Button
                                                className={`w-full gradient-primary text-white border-0 gap-2 ${canBuy ? "mb-2" : ""}`}
                                                onClick={() => navigate("/student-dashboard")}
                                            >
                                                <PlayCircle className="h-4 w-4" /> {t("courseDetail.accessCourse")}
                                            </Button>
                                        )}
                                        {canBuy && (
                                            <Button
                                                className="w-full bg-cta text-cta-foreground hover:bg-cta/90 border-0 gap-2"
                                                onClick={handleBuy}
                                                disabled={pendingOrder}
                                            >
                                                {pendingOrder ? (
<><Clock className="h-4 w-4" /> {t("courseDetail.orderPending")}</>
) : (
                                                    <><ShoppingCart className="h-4 w-4" /> {isEnrolled ? t("offers.upgradeCta") : t("courseDetail.buyNow")}</>
                                                )}
                                            </Button>
                                        )}
                                        {canBuy && (
                                            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                                                <ShieldCheck className="h-3.5 w-3.5 text-primary" /> {pendingOrder ? t("courseDetail.orderPendingHint") : t("courseDetail.securePayment")}
                                            </p>
                                        )}

                                        <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
                                            <li className="flex items-center gap-2">
                                                <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                                                {sortedVideos.length} {t("courseDetail.videoModules")}
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                                                {t("courseDetail.certificate")}
                                            </li>
                                            <li className="flex items-center gap-2">
                                                <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                                                {t("courseDetail.unlimitedAccess")}
                                            </li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ── Free Preview Video ── */}
                {previewVideo && (
                    <section id="preview-player" className="py-10 md:py-14 border-b border-border bg-card/30">
                        <div className="container max-w-6xl mx-auto px-4">
                            <div className="max-w-3xl mx-auto">
                                <div className="flex items-center gap-2 mb-4">
                                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold bg-orange-500/10 text-orange-500 border border-orange-500/20 px-3 py-1 rounded-full">
                                        <PlayCircle className="h-4 w-4" /> {t("courseDetail.freePreview")}
                                    </span>
                                    <span className="text-sm text-muted-foreground">{previewVideo.title}</span>
                                </div>
                                <div className="rounded-2xl overflow-hidden border border-border shadow-lg bg-black">
                                    <video
                                        className="w-full aspect-video"
                                        controls
                                        controlsList="nodownload"
                                        src={previewVideo.stream_url}
                                        preload="metadata"
                                    />
                                </div>
                                {previewVideo.description && (
                                    <p className="mt-3 text-sm text-muted-foreground">{previewVideo.description}</p>
                                )}
                            </div>
                        </div>
                    </section>
                )}

                {/* ── Syllabus ── */}
                <section className="py-12 md:py-16">
                    <div className="container max-w-6xl mx-auto px-4">
                        <div className="max-w-2xl">
                            <h2 className="text-2xl font-bold mb-2">{t("courseDetail.contentTitle")}</h2>
                            <p className="text-muted-foreground mb-8">
                                {sortedVideos.length} {t("courseDetail.modules")}
                                {!isEnrolled && (
                                    <span className="ml-2 inline-flex items-center gap-1 text-xs bg-orange-500/10 text-orange-500 border border-orange-500/20 px-2 py-0.5 rounded-full">
                                        <Lock className="h-3 w-3" /> {t("courseDetail.unlockPrompt")}
                                    </span>
                                )}
                            </p>

                            <div className="space-y-2">
                                {sortedVideos.map((video, i) => (
                                    <div
                                        key={video.id}
                                        className={`flex items-center gap-4 p-4 rounded-xl border transition-colors ${isEnrolled || (video as any).is_free_preview
                                            ? "bg-card border-border hover:border-primary/30 hover:bg-primary/5 cursor-pointer"
                                            : "bg-card/50 border-border/50"
                                            }`}
                                        onClick={() => {
                                            if (isEnrolled) navigate("/student-dashboard");
                                            else if ((video as any).is_free_preview) document.getElementById('preview-player')?.scrollIntoView({ behavior: 'smooth' });
                                        }}
                                    >
                                        {/* Order badge */}
                                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${isEnrolled || (video as any).is_free_preview
                                            ? "bg-primary/10 text-primary"
                                            : "bg-muted text-muted-foreground"
                                            }`}>
                                            {isEnrolled || (video as any).is_free_preview ? (
                                                <PlayCircle className="h-4 w-4" />
                                            ) : (
                                                <Lock className="h-4 w-4" />
                                            )}
                                        </div>

                                        {/* Title */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <p className={`text-sm font-medium truncate ${isEnrolled || (video as any).is_free_preview ? "text-foreground" : "text-muted-foreground"}`}>
                                                    {i + 1}. {video.title}
                                                </p>
                                                {(video as any).is_free_preview && (
                                                    <span className="text-xs bg-orange-500/10 text-orange-500 border border-orange-500/20 px-1.5 py-0.5 rounded-full shrink-0">
                                                        {t("courseDetail.free")}
                                                    </span>
                                                )}
                                            </div>
                                            {video.description && (
                                                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                                    {video.description}
                                                </p>
                                            )}
                                        </div>

                                        {/* Duration + lock */}
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="text-xs font-medium text-muted-foreground bg-background border border-border px-2 py-0.5 rounded-full tabular-nums">
                                                {formatDuration(video.duration_seconds)}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* CTA below syllabus */}
                            {!isEnrolled && sortedVideos.length > 0 && (
                                <div className="mt-8 p-6 bg-gradient-to-r from-primary/10 to-accent/10 rounded-2xl border border-primary/20 text-center">
                                    <Lock className="h-8 w-8 text-primary/50 mx-auto mb-3" />
                                    <p className="font-semibold text-lg mb-1">{t("courseDetail.unlockAllTitle")}</p>
                                    <p className="text-muted-foreground text-sm mb-5">
                                        {t("courseDetail.unlockAllDesc")}
                                    </p>
                                    <Button
                                        className="bg-cta text-cta-foreground hover:bg-cta/90 border-0 gap-2 px-8"
                                        onClick={handleBuy}
                                        disabled={pendingOrder}
                                    >
                                        {pendingOrder ? (
<><Clock className="h-4 w-4" /> {t("courseDetail.orderPending")}</>
) : (
                                            <><ShoppingCart className="h-4 w-4" /> {t("courseDetail.buyWithPrice", { price: formatPrice(couponData?.discounted_price ?? course.discounted_price ?? course.price_dzd) })}</>
                                        )}
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                <CourseFaq />
            </main>

            {/* Compact buy bar (appears when the purchase card is off-screen) */}
            {!isEnrolled && (
                <div
                    className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-md shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.25)] transition-transform duration-300 motion-reduce:transition-none ${showBuyBar ? "translate-y-0" : "translate-y-full"}`}
                    aria-hidden={!showBuyBar}
                >
                    <div className="container flex items-center gap-4 py-3">
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">{course.title}</p>
                            <p className="text-sm">
                                {currentOffer && <span className="me-2 text-muted-foreground">{t(`offers.name.${currentOffer.key}`)} ·</span>}
                                <span className="font-bold text-foreground">{formatPrice(toPay)} DZD</span>
                            </p>
                        </div>
                        <Button
                            className="shrink-0 bg-cta text-cta-foreground hover:bg-cta/90 gap-2"
                            onClick={handleBuy}
                            disabled={pendingOrder}
                            tabIndex={showBuyBar ? 0 : -1}
                        >
                            {pendingOrder ? <Clock className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
                            {pendingOrder ? t("courseDetail.orderPending") : t("courseDetail.buyNow")}
                        </Button>
                    </div>
                </div>
            )}
            <CheckoutDialog
                open={checkoutOpen}
                onOpenChange={setCheckoutOpen}
                courseId={course.id}
                courseTitle={course.title}
                amount={toPay}
                offer={currentOffer?.key ?? "course"}
                couponCode={couponData ? couponCode : undefined}
                onOrdered={() => setPendingOrder(true)}
            />
            <Footer />
        </div>
    );
};

export default CourseDetail;
