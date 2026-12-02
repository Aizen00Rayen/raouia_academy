import { homeForRole } from "@/lib/session";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ArrowRight, Lock, Mail, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

const createFormSchema = (t: (key: string) => string) => z.object({
    username: z.string().min(3, t("auth.adminLogin.usernameRequired")),
    password: z.string().min(6, t("auth.adminLogin.passwordRequired")),
});

const AdminLogin = () => {
    const { toast } = useToast();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [isSubmitting, setIsSubmitting] = useState(false);
    // Second step when the admin account has two-factor authentication enabled.
    const [otpStep, setOtpStep] = useState(false);
    const [otp, setOtp] = useState("");
    const [otpError, setOtpError] = useState("");

    const form = useForm<z.infer<ReturnType<typeof createFormSchema>>>({
        resolver: zodResolver(createFormSchema(t)),
        defaultValues: { username: "", password: "" },
    });

    const onSubmit = async (values: z.infer<ReturnType<typeof createFormSchema>>) => {
        setIsSubmitting(true);
        try {
            const response = await fetch("/api/auth/login/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(otpStep ? { ...values, otp } : values),
            });

            const data = await response.json();
            const first = (v: unknown) => (Array.isArray(v) ? v[0] : v) as string | undefined;

            if (!response.ok && data.otp_required) {
                if (otpStep) setOtpError(first(data.detail) || t("auth.adminLogin.otpInvalid"));
                setOtpStep(true);
                setOtp("");
                return;
            }
            if (!response.ok) {
                throw new Error(first(data.detail) || data.non_field_errors?.[0] || t("auth.adminLogin.connectionError"));
            }

            localStorage.setItem("access_token", data.access);
            localStorage.setItem("user_role", data.user.role);

            toast({ title: t("auth.adminLogin.successTitle"), description: t("auth.adminLogin.successDesc") });
            navigate(homeForRole(data.user.role));

        } catch (error: any) {
            toast({ variant: "destructive", title: t("auth.adminLogin.errorTitle"), description: error.message });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center pt-24 pb-16 px-4">
                <div className="w-full max-w-md bg-card border border-border rounded-2xl p-8 shadow-sm relative overflow-hidden animate-fade-in">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none" />

                    <div className="text-center mb-8 relative z-10">
                        <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-primary/10 mb-4">
                            <ShieldCheck className="h-6 w-6 text-primary" />
                        </div>
                        <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">{t("auth.adminLogin.title")}</h1>
                        <p className="text-sm text-muted-foreground">{t("auth.adminLogin.subtitle")}</p>
                    </div>

                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 relative z-10">
                            <FormField control={form.control} name="username" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("auth.adminLogin.username")}</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                            <Input placeholder={t("auth.adminLogin.usernamePlaceholder")} className="pl-10 bg-background/50" {...field} />
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />

                            <FormField control={form.control} name="password" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("auth.adminLogin.password")}</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                            <Input type="password" placeholder="••••••••" className="pl-10 bg-background/50" {...field} />
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />

                            {otpStep && (
                                <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
                                    <label htmlFor="otp" className="text-sm font-medium text-foreground">{t("auth.adminLogin.otpLabel")}</label>
                                    <p className="text-xs text-muted-foreground">{t("auth.adminLogin.otpHelp")}</p>
                                    <Input
                                        id="otp"
                                        autoFocus
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        maxLength={6}
                                        placeholder="123456"
                                        value={otp}
                                        onChange={(e) => { setOtp(e.target.value.replace(/\D/g, "")); setOtpError(""); }}
                                        className="text-center text-lg tracking-[0.5em] font-mono bg-background"
                                        aria-invalid={!!otpError}
                                        aria-describedby={otpError ? "otp-error" : undefined}
                                    />
                                    {otpError && <p id="otp-error" className="text-sm text-destructive">{otpError}</p>}
                                </div>
                            )}

                            <Button type="submit" className="w-full h-11 gradient-primary text-white border-0 mt-2" disabled={isSubmitting || (otpStep && otp.length !== 6)}>
                                {isSubmitting ? t("auth.adminLogin.connecting") : t("auth.adminLogin.submit")}
                                {!isSubmitting && <ArrowRight className="ms-2 h-4 w-4 rtl:-scale-x-100" />}
                            </Button>
                        </form>
                    </Form>
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default AdminLogin;
