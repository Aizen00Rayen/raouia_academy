import { XCircle, ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useTranslation } from "react-i18next";

const PaymentFailed = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center px-4 py-20">
                <div className="max-w-md w-full text-center">
                    {/* Icon */}
                    <div className="relative inline-flex items-center justify-center mb-8">
                        <div className="relative w-24 h-24 rounded-full bg-red-500/10 flex items-center justify-center">
                            <XCircle className="h-12 w-12 text-red-500" />
                        </div>
                    </div>

                    <h1 className="text-3xl font-bold mb-3">{t("paymentFailed.title")}</h1>
                    <p className="text-muted-foreground text-lg mb-2">
                        {t("paymentFailed.desc1")}
                    </p>
                    <p className="text-muted-foreground mb-10">
                        {t("paymentFailed.desc2")}
                    </p>

                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Button
                            className="gradient-primary text-white border-0 gap-2"
                            onClick={() => navigate("/courses")}
                        >
                            <RotateCcw className="h-4 w-4" /> {t("paymentFailed.retryCourses")}
                        </Button>
                        <Button variant="outline" onClick={() => navigate(-1)} className="gap-2">
                            <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> {t("paymentFailed.back")}
                        </Button>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default PaymentFailed;
