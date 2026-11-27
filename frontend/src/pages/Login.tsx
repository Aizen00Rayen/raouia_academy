import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useGoogleLogin } from "@react-oauth/google";
import { useTranslation } from "react-i18next";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const Login = () => {
    const { toast } = useToast();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const routeByRole = (role: string) => {
        if (role === "admin") navigate("/admin-dashboard");
        else if (role === "teacher") navigate("/teacher-dashboard");
        else navigate("/courses");
    };

    const googleLogin = useGoogleLogin({
        flow: "auth-code",
        onSuccess: async (codeResponse) => {
            setIsSubmitting(true);
            try {
                const response = await fetch("/api/auth/google/", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ code: codeResponse.code }),
                });

                const data = await response.json();

                if (!response.ok) {
                    if (response.status === 404) {
                        toast({ variant: "destructive", title: t("auth.login.notFoundTitle"), description: t("auth.login.notFoundDesc") });
                        navigate("/register");
                        return;
                    }
                    throw new Error(data.detail || t("auth.login.connectionError"));
                }

                if (data.pending_approval) {
                    toast({ title: t("auth.login.pendingTitle"), description: data.detail });
                    return;
                }

                localStorage.setItem("access_token", data.access);
                localStorage.setItem("user_role", data.user.role);

                toast({ title: t("auth.login.successTitle"), description: t("auth.login.successDesc") });
                routeByRole(data.user.role);

            } catch (error: any) {
                toast({ variant: "destructive", title: t("auth.login.errorTitle"), description: error.message });
            } finally {
                setIsSubmitting(false);
            }
        },
        onError: () => toast({ variant: "destructive", title: t("auth.login.errorTitle"), description: t("auth.login.googleError") }),
    });

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center pt-24 pb-16 px-4">
                <div className="w-full max-w-md bg-card border border-border rounded-2xl p-8 shadow-sm relative overflow-hidden animate-fade-in">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none" />

                    <div className="text-center mb-8 relative z-10">
                        <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">{t("auth.login.title")}</h1>
                        <p className="text-sm text-muted-foreground">{t("auth.login.subtitle")}</p>
                    </div>

                    <div className="relative z-10 space-y-5">
                        <Button
                            type="button"
                            onClick={() => googleLogin()}
                            disabled={isSubmitting}
                            className="w-full h-11 gap-2"
                            variant="outline"
                        >
                            <svg className="h-4 w-4" viewBox="0 0 24 24"><path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                            {t("auth.login.googleBtn")}
                        </Button>

                        <p className="text-center text-sm text-muted-foreground">
                            {t("auth.login.noAccount")}{" "}
                            <Link to="/register" className="text-primary hover:underline font-medium">{t("auth.login.createAccount")}</Link>
                        </p>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default Login;
