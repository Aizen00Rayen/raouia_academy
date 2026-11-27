import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { User, AtSign } from "lucide-react";
import { useGoogleLogin } from "@react-oauth/google";
import { useTranslation } from "react-i18next";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const createFormSchema = (t: (key: string) => string) => z.object({
    full_name: z.string().min(2, t("auth.register.fullNameRequired")),
    username: z.string().min(3, t("auth.register.usernameLength")).max(30, t("auth.register.usernameLength")).regex(/^[a-zA-Z0-9_.]+$/, t("auth.register.usernameFormat")),
    role: z.enum(["student", "teacher"], { error: t("auth.register.roleRequired") }),
});

const Register = () => {
    const { toast } = useToast();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<z.infer<ReturnType<typeof createFormSchema>>>({
        resolver: zodResolver(createFormSchema(t)),
        defaultValues: { full_name: "", username: "", role: "student" },
    });

    const completeGoogleSignup = async (code: string, values: z.infer<ReturnType<typeof createFormSchema>>) => {
        setIsSubmitting(true);
        try {
            const response = await fetch("/api/auth/google/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, ...values }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || t("auth.register.signupError"));
            }

            if (data.pending_approval) {
                toast({
                    title: t("auth.register.successTitle"),
                    description: t("auth.register.successDesc"),
                });
                navigate("/login");
                return;
            }

            localStorage.setItem("access_token", data.access);
            localStorage.setItem("user_role", data.user.role);

            toast({ title: t("auth.register.welcomeTitle"), description: t("auth.register.welcomeDesc") });

            if (data.user.role === "teacher") navigate("/teacher-dashboard");
            else navigate("/courses");

        } catch (error: any) {
            toast({ variant: "destructive", title: t("auth.register.errorTitle"), description: error.message });
        } finally {
            setIsSubmitting(false);
        }
    };

    const googleSignup = useGoogleLogin({
        flow: "auth-code",
        onSuccess: (codeResponse) => completeGoogleSignup(codeResponse.code, form.getValues()),
        onError: () => toast({ variant: "destructive", title: t("auth.register.errorTitle"), description: t("auth.register.googleError") }),
    });

    const onSubmit = (values: z.infer<ReturnType<typeof createFormSchema>>) => {
        googleSignup();
    };

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center pt-24 pb-16 px-4">
                <div className="w-full max-w-md bg-card border border-border rounded-2xl p-8 shadow-sm relative overflow-hidden animate-fade-in">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none" />

                    <div className="text-center mb-8 relative z-10">
                        <h1 className="text-3xl font-bold tracking-tight text-foreground mb-2">{t("auth.register.title")}</h1>
                        <p className="text-sm text-muted-foreground">{t("auth.register.subtitle")}</p>
                    </div>

                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 relative z-10">
                            <FormField control={form.control} name="full_name" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("auth.register.fullName")}</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                            <Input placeholder={t("auth.register.fullNamePlaceholder")} className="pl-10 bg-background/50" {...field} />
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />

                            <FormField control={form.control} name="username" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("auth.register.username")}</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <AtSign className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                            <Input placeholder={t("auth.register.usernamePlaceholder")} className="pl-10 bg-background/50" {...field} />
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />

                            <FormField control={form.control} name="role" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("auth.register.role")}</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger className="bg-background/50">
                                                <SelectValue placeholder={t("auth.register.rolePlaceholder")} />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="student">{t("auth.register.roleStudent")}</SelectItem>
                                            <SelectItem value="teacher">{t("auth.register.roleTeacher")}</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )} />

                            {form.watch("role") === "teacher" && (
                                <p className="text-xs text-muted-foreground bg-orange-500/10 border border-orange-500/20 rounded-lg p-3">
                                    {t("auth.register.teacherNotice")}
                                </p>
                            )}

                            <Button type="submit" className="w-full h-11 gradient-primary text-white border-0 mt-2 gap-2" disabled={isSubmitting}>
                                <svg className="h-4 w-4" viewBox="0 0 24 24"><path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                                {isSubmitting ? t("auth.register.creating") : t("auth.register.submit")}
                            </Button>
                        </form>
                    </Form>

                    <p className="text-center text-sm text-muted-foreground mt-6 relative z-10">
                        {t("auth.register.haveAccount")}{" "}
                        <Link to="/login" className="text-primary hover:underline font-medium">{t("auth.register.signIn")}</Link>
                    </p>
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default Register;
