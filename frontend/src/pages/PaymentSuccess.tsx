import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { CheckCircle2, BookOpen, ArrowRight, Loader2, XCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useTranslation } from "react-i18next";

const API = "/api";

const PaymentSuccess = () => {
    const { tag } = useParams<{ tag?: string }>();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const token = localStorage.getItem("access_token");

    const [status, setStatus] = useState<"loading" | "paid" | "pending" | "error" | "review">("loading");
    // A ref, not state: the retry runs from a setTimeout closure, which would
    // otherwise always see the initial value and poll forever.
    const attemptsRef = useRef(0);
    const MAX_ATTEMPTS = 5;

    useEffect(() => {
        if (!tag) {
            // No tag → just show success (legacy or direct navigation)
            setStatus("paid");
            return;
        }
        if (!token) {
            navigate("/login");
            return;
        }
        verifyPayment();
    }, [tag]);

    const verifyPayment = async () => {
        if (!tag || !token) return;
        setStatus("loading");
        try {
            const res = await fetch(`${API}/payment/verify/`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                body: JSON.stringify({ redirection_tag: tag }),
            });
            const data = await res.json();
            if (res.ok && data.paid) {
                setStatus("paid");
            } else if (res.status === 409) {
                // Paid on Paypart but not automatically verifiable: held for manual review.
                setStatus("review");
            } else if (res.ok && !data.paid) {
                attemptsRef.current += 1;
                if (attemptsRef.current < MAX_ATTEMPTS) {
                    // Retry after 3 seconds (Paypart may take a moment)
                    setTimeout(() => verifyPayment(), 3000);
                    setStatus("pending");
                } else {
                    setStatus("pending");
                }
            } else {
                setStatus("error");
            }
        } catch {
            setStatus("error");
        }
    };

    if (status === "loading") {
        return (
            <div className="min-h-screen bg-background flex flex-col">
                <Navbar />
                <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center">
                    <div className="text-center">
                        <Loader2 className="h-14 w-14 animate-spin text-primary mx-auto mb-4" />
                        <p className="text-lg font-semibold">{t("paymentSuccess.verifying")}</p>
                        <p className="text-sm text-muted-foreground mt-1">{t("paymentSuccess.verifyingDesc")}</p>
                    </div>
                </main>
            </div>
        );
    }

    if (status === "pending") {
        return (
            <div className="min-h-screen bg-background flex flex-col">
                <Navbar />
                <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center px-4 py-20">
                    <div className="max-w-md w-full text-center">
                        <div className="relative inline-flex items-center justify-center mb-8">
                            <div className="absolute w-32 h-32 rounded-full bg-yellow-500/10 animate-pulse" />
                            <div className="relative w-24 h-24 rounded-full bg-yellow-500/20 flex items-center justify-center">
                                <RefreshCw className="h-12 w-12 text-yellow-500 animate-spin" />
                            </div>
                        </div>
                        <h1 className="text-3xl font-bold mb-3">{t("paymentSuccess.pendingTitle")}</h1>
                        <p className="text-muted-foreground mb-2">
                            {t("paymentSuccess.pendingDesc1")}
                        </p>
                        <p className="text-sm text-muted-foreground mb-8">
                            {t("paymentSuccess.pendingDesc2")}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <Button className="gradient-primary text-white border-0 gap-2" onClick={verifyPayment}>
                                <RefreshCw className="h-4 w-4" /> {t("paymentSuccess.recheck")}
                            </Button>
                            <Button variant="outline" onClick={() => navigate("/student-dashboard")} className="gap-2">
                                {t("paymentSuccess.goToSpace")} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                            </Button>
                        </div>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    if (status === "review") {
        return (
            <div className="min-h-screen bg-background flex flex-col">
                <Navbar />
                <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center px-4 py-20">
                    <div className="max-w-md w-full text-center">
                        <div className="relative inline-flex items-center justify-center mb-8">
                            <div className="relative w-24 h-24 rounded-full bg-yellow-500/20 flex items-center justify-center">
                                <RefreshCw className="h-12 w-12 text-yellow-500" />
                            </div>
                        </div>
                        <h1 className="text-3xl font-bold mb-3">{t("paymentSuccess.reviewTitle")}</h1>
                        <p className="text-muted-foreground mb-4">{t("paymentSuccess.reviewDesc")}</p>
                        <p className="text-sm mb-8">
                            {t("paymentSuccess.reference")} <code className="font-mono font-semibold">{tag}</code>
                        </p>
                        <Button variant="outline" onClick={() => navigate("/student-dashboard")} className="gap-2">
                            {t("paymentSuccess.goToSpace")} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                        </Button>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    if (status === "error") {
        return (
            <div className="min-h-screen bg-background flex flex-col">
                <Navbar />
                <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center px-4 py-20">
                    <div className="max-w-md w-full text-center">
                        <div className="relative inline-flex items-center justify-center mb-8">
                            <div className="relative w-24 h-24 rounded-full bg-red-500/20 flex items-center justify-center">
                                <XCircle className="h-12 w-12 text-red-500" />
                            </div>
                        </div>
                        <h1 className="text-3xl font-bold mb-3">{t("paymentSuccess.errorTitle")}</h1>
                        <p className="text-muted-foreground mb-8">
                            {t("paymentSuccess.errorDesc")}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <Button className="gradient-primary text-white border-0 gap-2" onClick={verifyPayment}>
                                <RefreshCw className="h-4 w-4" /> {t("paymentSuccess.retry")}
                            </Button>
                            <Button variant="outline" onClick={() => navigate("/")} className="gap-2">
                                {t("paymentSuccess.backHome")} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                            </Button>
                        </div>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    // Paid!
    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center px-4 py-20">
                <div className="max-w-md w-full text-center">
                    <div className="relative inline-flex items-center justify-center mb-8">
                        <div className="absolute w-32 h-32 rounded-full bg-green-500/10 animate-ping" />
                        <div className="relative w-24 h-24 rounded-full bg-green-500/20 flex items-center justify-center">
                            <CheckCircle2 className="h-12 w-12 text-green-500" />
                        </div>
                    </div>

                    <h1 className="text-3xl font-bold mb-3">{t("paymentSuccess.successTitle")}</h1>
                    <p className="text-muted-foreground text-lg mb-2">
                        {t("paymentSuccess.successDesc1")}
                    </p>
                    <p className="text-muted-foreground mb-10">
                        {t("paymentSuccess.successDesc2")}
                    </p>

                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Button
                            className="gradient-primary text-white border-0 gap-2"
                            onClick={() => navigate("/student-dashboard")}
                        >
                            <BookOpen className="h-4 w-4" /> {t("paymentSuccess.goToSpace")}
                        </Button>
                        <Button variant="outline" onClick={() => navigate("/")} className="gap-2">
                            {t("paymentSuccess.backHome")} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                        </Button>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default PaymentSuccess;
