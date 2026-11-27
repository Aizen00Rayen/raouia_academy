import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
    Sparkles, ArrowRight, CheckCircle2, Globe, Smartphone,
    Megaphone, Palette, Camera, Share2, MessageCircle, Mail,
    Building2, Star, Zap, ShieldCheck, Factory, Rocket
} from "lucide-react";
import { useState } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import logo from "@/assets/brand/raouia-mark.png";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import {
    Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const createFormSchema = (t: (key: string) => string) => z.object({
    fullName: z.string().min(2, { message: t("brand.validation.nameMin") }),
    email: z.string().email({ message: t("brand.validation.emailInvalid") }),
    phone: z.string().min(9, { message: t("brand.validation.phoneInvalid") }),
    brandName: z.string().optional(),
    productCategory: z.string({ error: t("brand.validation.categoryRequired") }),
    description: z.string().min(20, { message: t("brand.validation.descriptionMin") }),
});

const roadmapSteps = [
    { key: "s01", phase: "bequer", icon: MessageCircle, color: "from-violet-500/20 to-purple-500/10", iconBg: "bg-violet-500", side: "left" },
    { key: "s02", phase: "bequer", icon: Star, color: "from-violet-500/20 to-purple-500/10", iconBg: "bg-violet-500", side: "right" },
    { key: "s03", phase: "bequer", icon: Sparkles, color: "from-violet-500/20 to-purple-500/10", iconBg: "bg-violet-500", side: "left" },
    { key: "s04", phase: "bequer", icon: CheckCircle2, color: "from-violet-500/20 to-purple-500/10", iconBg: "bg-violet-500", side: "right" },
    { key: "s05", phase: "partners", icon: ShieldCheck, color: "from-amber-500/20 to-orange-500/10", iconBg: "bg-amber-500", side: "left" },
    { key: "s06", phase: "spectra", icon: Palette, color: "from-blue-500/20 to-cyan-500/10", iconBg: "bg-blue-500", side: "right" },
    { key: "s07", phase: "partners", icon: Factory, color: "from-amber-500/20 to-orange-500/10", iconBg: "bg-amber-500", side: "left" },
    { key: "s08", phase: "spectra", icon: Globe, color: "from-blue-500/20 to-cyan-500/10", iconBg: "bg-blue-500", side: "right" },
    { key: "s09", phase: "bigDay", icon: Rocket, color: "from-yellow-500/20 to-orange-500/10", iconBg: "bg-gradient-to-r from-primary to-accent", side: "left" },
    { key: "s10", phase: "partners", icon: Megaphone, color: "from-amber-500/20 to-orange-500/10", iconBg: "bg-amber-500", side: "right" },
];

const Brand = () => {
    const { toast } = useToast();
    const { t } = useTranslation();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    const form = useForm<z.infer<ReturnType<typeof createFormSchema>>>({
        resolver: zodResolver(createFormSchema(t)),
        defaultValues: {
            fullName: "",
            email: "",
            phone: "",
            brandName: "",
            description: "",
        },
    });

    async function onSubmit(values: z.infer<ReturnType<typeof createFormSchema>>) {
        setIsSubmitting(true);
        try {
            const response = await fetch("/api/brand/requests/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    full_name: values.fullName,
                    email: values.email,
                    phone: values.phone,
                    brand_name: values.brandName,
                    product_category: values.productCategory,
                    description: values.description,
                }),
            });

            if (!response.ok) throw new Error(t("brand.toast.sendError"));

            setIsSubmitting(false);
            setIsSuccess(true);
            toast({ title: t("brand.toast.successTitle"), description: t("brand.toast.successDesc") });
        } catch (error: any) {
            setIsSubmitting(false);
            toast({ variant: "destructive", title: t("brand.toast.errorTitle"), description: error.message || t("brand.toast.genericError") });
        }
    }

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />

            <main id="main-content" tabIndex={-1} className="flex-1 pt-20 pb-16">

                {/* ── HERO SECTION ── */}
                <section className="relative py-20 overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-accent/5 pointer-events-none" />
                    {/* Decorative orbs */}
                    <div className="absolute top-20 left-10 w-64 h-64 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
                    <div className="absolute bottom-10 right-10 w-80 h-80 bg-accent/10 rounded-full blur-3xl pointer-events-none" />

                    <div className="container max-w-6xl mx-auto px-4 relative z-10">
                        <div className="flex flex-col lg:flex-row items-center gap-12">
                            {/* Left: Text */}
                            <motion.div
                                className="flex-1 text-center lg:text-left"
                                initial={{ opacity: 0, x: -30 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.6 }}
                            >
                                <div className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary mb-6">
                                    <Sparkles className="mr-2 h-4 w-4" />
                                    {t("brand.badge")}
                                </div>

                                <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground leading-tight mb-6">
                                    <span className="font-light">{t("brand.titlePrefix")}</span>{" "}
                                    {t("brand.titleMid")}{" "}
                                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
                                        {t("brand.titleHighlight")}
                                    </span>{" "}
                                    {t("brand.titleSuffix")}
                                </h1>

                                <p className="text-xl text-muted-foreground leading-relaxed mb-8 max-w-2xl">
                                    {t("brand.desc")}
                                </p>

                                <div className="flex flex-wrap gap-3 justify-center lg:justify-start">
                                    {["tag1", "tag2", "tag3", "tag4", "tag5"].map((tagKey) => (
                                        <span key={tagKey} className="px-3 py-1 bg-card border border-border rounded-full text-sm font-medium text-foreground">
                                            ✶ {t(`brand.tags.${tagKey}`)}
                                        </span>
                                    ))}
                                </div>
                            </motion.div>

                            {/* Right: Collaboration Card */}
                            <motion.div
                                className="w-full lg:w-96 shrink-0"
                                initial={{ opacity: 0, x: 30 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.6, delay: 0.2 }}
                            >
                                <div className="relative group">
                                    {/* Glow */}
                                    <div className="absolute inset-0 bg-gradient-to-r from-primary to-accent rounded-3xl blur-2xl opacity-20 group-hover:opacity-40 transition-opacity duration-500" />
                                    <div className="relative bg-black rounded-3xl p-8 border border-white/10 shadow-2xl overflow-hidden text-center">
                                        {/* Background pattern */}
                                        <div className="absolute inset-0 opacity-10">
                                            {[...Array(6)].map((_, i) => (
                                                <div key={i} className="absolute border border-white/20 rotate-12"
                                                    style={{
                                                        width: `${80 + i * 40}px`, height: `${80 + i * 40}px`,
                                                        top: `${10 + i * 5}%`, left: `${10 + i * 5}%`
                                                    }} />
                                            ))}
                                        </div>

                                        <div className="relative z-10">
                                            {/* Logos side by side */}
                                            <div className="flex items-center justify-center gap-4 mb-5">
                                                {/* The Bequer logo */}
                                                <div className="flex flex-col items-center">
                                                    <img
                                                        src={logo}
                                                        alt="The Bequer"
                                                        className="w-16 h-16 object-contain rounded-xl mb-2 drop-shadow-2xl"
                                                    />
                                                    <span className="text-white font-black text-sm tracking-widest uppercase">The Bequer</span>
                                                </div>

                                                {/* X Separator */}
                                                <div className="flex flex-col items-center px-2">
                                                    <span className="text-3xl font-black text-white/40">×</span>
                                                </div>

                                                {/* Spectra logo */}
                                                <div className="flex flex-col items-center">
                                                    <img
                                                        src="/spectra-logo.png"
                                                        alt="Spectra Agency"
                                                        className="w-16 h-16 object-contain mb-2 drop-shadow-2xl"
                                                        onError={(e) => {
                                                            const el = e.target as HTMLImageElement;
                                                            el.style.display = "none";
                                                            const fallback = el.nextElementSibling as HTMLElement;
                                                            if (fallback) fallback.style.display = "flex";
                                                        }}
                                                    />
                                                    <div className="hidden w-16 h-16 mb-2 items-center justify-center">
                                                        <div className="text-5xl font-black text-white" style={{ textShadow: "0 0 20px rgba(255,255,255,0.4)" }}>S</div>
                                                    </div>
                                                    <span className="text-white font-black text-sm tracking-widest uppercase">Spectra</span>
                                                </div>
                                            </div>

                                            {/* Collab label */}
                                            <div className="bg-white/10 rounded-xl px-4 py-3 mb-4 border border-white/10">
                                                <p className="text-white/90 text-sm font-semibold mb-1">{t("brand.collab.title")}</p>
                                                <p className="text-white/60 text-xs leading-relaxed">
                                                    {t("brand.collab.desc")}
                                                </p>
                                            </div>

                                            {/* Stars */}
                                            <div className="flex justify-center gap-1">
                                                {[...Array(5)].map((_, i) => (
                                                    <Star key={i} className="h-4 w-4 text-yellow-400 fill-yellow-400" />
                                                ))}
                                            </div>
                                            <p className="text-white/50 text-xs mt-2">{t("brand.collab.premium")}</p>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    </div>
                </section>

                {/* ── ROADMAP SECTION ── */}
                <section className="py-16 md:py-20">
                    <div className="container max-w-5xl mx-auto px-4">
                        <div className="text-center mb-14">
                            <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-4 py-1.5 text-sm font-medium text-accent mb-4">
                                <Zap className="h-4 w-4" /> {t("brand.roadmap.badge")}
                            </div>
                            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
                                {t("brand.roadmap.titlePrefix")}
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent"> {t("brand.roadmap.titleHighlight")}</span>
                            </h2>
                            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                                {t("brand.roadmap.desc")}
                            </p>
                        </div>

                        <div className="relative">
                            {/* Vertical line */}
                            <div className="absolute left-8 md:left-1/2 top-0 bottom-0 w-0.5 bg-gradient-to-b from-primary via-accent to-primary/20 hidden sm:block" style={{ transform: 'translateX(-50%)' }} />

                            {roadmapSteps.map((item, i) => (
                                <motion.div
                                    key={item.key}
                                    className={`relative flex flex-col sm:flex-row gap-6 mb-10 ${item.side === 'right' ? 'sm:flex-row-reverse' : ''
                                        }`}
                                    initial={{ opacity: 0, y: 24 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    transition={{ delay: i * 0.08, duration: 0.5 }}
                                >
                                    {/* Timeline dot */}
                                    <div className="absolute left-8 sm:left-1/2 top-6 w-4 h-4 rounded-full border-4 border-background bg-primary hidden sm:block" style={{ transform: 'translate(-50%, 0)' }} />

                                    {/* Spacer for alternating */}
                                    <div className="hidden sm:block flex-1" />

                                    {/* Card */}
                                    <div className={`flex-1 sm:max-w-[calc(50%-2rem)] ${item.side === 'right' ? 'sm:mr-8' : 'sm:ml-8'}`}>
                                        <div className={`p-6 rounded-2xl border border-border bg-gradient-to-br ${item.color} hover:shadow-lg transition-all duration-300`}>
                                            <div className="flex items-center gap-3 mb-3">
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.iconBg} shrink-0`}>
                                                    <item.icon className="h-5 w-5 text-white" />
                                                </div>
                                                <div>
                                                    <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${item.phase === 'bequer' ? 'bg-violet-500/20 text-violet-400' :
                                                        item.phase === 'spectra' ? 'bg-blue-500/20 text-blue-400' :
                                                            item.phase === 'partners' ? 'bg-amber-500/20 text-amber-500' :
                                                                'bg-yellow-500/20 text-yellow-400'
                                                        }`}>{t(`brand.roadmap.phases.${item.phase}`)}</span>
                                                    <p className="text-[11px] text-muted-foreground mt-0.5">{t("brand.roadmap.stepLabel")} {item.key.slice(1)}</p>
                                                </div>
                                            </div>
                                            <h3 className="font-bold text-foreground text-base mb-2">{t(`brand.roadmap.steps.${item.key}.title`)}</h3>
                                            <p className="text-sm text-muted-foreground leading-relaxed">{t(`brand.roadmap.steps.${item.key}.desc`)}</p>
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ── CONTACT + FORM SECTION ── */}
                < section className="py-8" >
                    <div className="container max-w-6xl mx-auto px-4">
                        <div className="grid lg:grid-cols-2 gap-12 items-start">

                            {/* Left: Contact Info */}
                            <div className="space-y-8">
                                <div>
                                    <h2 className="text-3xl font-bold text-foreground mb-3">
                                        {t("brand.contact.title")}
                                    </h2>
                                    <p className="text-muted-foreground text-lg leading-relaxed">
                                        {t("brand.contact.desc")}
                                    </p>
                                </div>

                                {/* Why choose us */}
                                <div className="space-y-3">
                                    {["why1", "why2", "why3", "why4", "why5"].map((key) => (
                                        <div key={key} className="flex items-center gap-3">
                                            <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
                                            <span className="text-foreground font-medium">{t(`brand.contact.${key}`)}</span>
                                        </div>
                                    ))}
                                </div>

                                {/* Contact Methods */}
                                <div className="space-y-4 pt-2">
                                    <h3 className="font-bold text-foreground text-lg">{t("brand.contact.directTitle")}</h3>

                                    <a
                                        href="https://wa.me/213563744285"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-4 p-4 rounded-xl border border-green-500/20 bg-green-500/5 hover:bg-green-500/10 hover:border-green-500/40 transition-all duration-200 group"
                                    >
                                        <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                            <MessageCircle className="h-6 w-6 text-white" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">{t("brand.contact.whatsappLabel")}</p>
                                            <p className="text-sm text-muted-foreground">+213 563 74 42 85</p>
                                            <p className="text-xs text-green-500 font-medium mt-0.5">{t("brand.contact.whatsappResponse")}</p>
                                        </div>
                                        <ArrowRight className="h-5 w-5 text-muted-foreground ml-auto group-hover:text-green-500 group-hover:translate-x-1 transition-all rtl:-scale-x-100" />
                                    </a>

                                    <a
                                        href="mailto:contact@thebequer.tech"
                                        className="flex items-center gap-4 p-4 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 hover:border-primary/40 transition-all duration-200 group"
                                    >
                                        <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                            <Mail className="h-6 w-6 text-white" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">{t("brand.contact.emailLabel")}</p>
                                            <p className="text-sm text-muted-foreground">contact@thebequer.tech</p>
                                            <p className="text-xs text-primary font-medium mt-0.5">{t("brand.contact.emailResponse")}</p>
                                        </div>
                                        <ArrowRight className="h-5 w-5 text-muted-foreground ml-auto group-hover:text-primary group-hover:translate-x-1 transition-all rtl:-scale-x-100" />
                                    </a>
                                </div>
                            </div>

                            {/* Right: Form */}
                            <div className="bg-card border border-border rounded-2xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -mr-32 -mt-32 pointer-events-none" />

                                {isSuccess ? (
                                    <div className="flex flex-col items-center justify-center text-center space-y-4 py-12 animate-fade-in relative z-10">
                                        <div className="h-20 w-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-2">
                                            <CheckCircle2 className="h-10 w-10" />
                                        </div>
                                        <h3 className="text-2xl font-bold text-foreground">{t("brand.form.successTitle")}</h3>
                                        <p className="text-muted-foreground max-w-sm">
                                            {t("brand.form.successDesc")}
                                        </p>
                                        <div className="flex gap-3 mt-4">
                                            <a
                                                href="https://wa.me/213563744285"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-2 px-5 py-2.5 bg-green-500 text-white rounded-xl text-sm font-semibold hover:bg-green-600 transition-colors"
                                            >
                                                <MessageCircle className="h-4 w-4" /> {t("brand.form.whatsappBtn")}
                                            </a>
                                            <Button variant="outline" onClick={() => { setIsSuccess(false); form.reset(); }}>
                                                {t("brand.form.newProject")}
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <Form {...form}>
                                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 relative z-10">
                                            <div className="space-y-1 mb-6">
                                                <h3 className="text-2xl font-semibold text-foreground">{t("brand.form.heading")}</h3>
                                                <p className="text-sm text-muted-foreground">{t("brand.form.subheading")}</p>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                                <FormField control={form.control} name="fullName" render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel>{t("brand.form.fullName")}</FormLabel>
                                                        <FormControl><Input placeholder={t("brand.form.fullNamePlaceholder")} className="bg-background/50" {...field} /></FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )} />
                                                <FormField control={form.control} name="email" render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel>{t("brand.form.email")}</FormLabel>
                                                        <FormControl><Input placeholder={t("brand.form.emailPlaceholder")} type="email" className="bg-background/50" {...field} /></FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )} />
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                                <FormField control={form.control} name="phone" render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel>{t("brand.form.phone")}</FormLabel>
                                                        <FormControl><Input placeholder={t("brand.form.phonePlaceholder")} className="bg-background/50" {...field} /></FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )} />
                                                <FormField control={form.control} name="brandName" render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel>{t("brand.form.brandName")}</FormLabel>
                                                        <FormControl><Input placeholder={t("brand.form.brandNamePlaceholder")} className="bg-background/50" {...field} /></FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )} />
                                            </div>

                                            <FormField control={form.control} name="productCategory" render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>{t("brand.form.projectType")}</FormLabel>
                                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                        <FormControl>
                                                            <SelectTrigger className="bg-background/50">
                                                                <SelectValue placeholder={t("brand.form.projectTypePlaceholder")} />
                                                            </SelectTrigger>
                                                        </FormControl>
                                                        <SelectContent>
                                                            <SelectItem value="Produits de soins du visage">{t("brand.form.opt1")}</SelectItem>
                                                            <SelectItem value="Produits de soins du corps">{t("brand.form.opt2")}</SelectItem>
                                                            <SelectItem value="Produits de soins capillaires">{t("brand.form.opt3")}</SelectItem>
                                                            <SelectItem value="Parfums">{t("brand.form.opt4")}</SelectItem>
                                                            <SelectItem value="Produits de maquillage">{t("brand.form.opt5")}</SelectItem>
                                                            <SelectItem value="Produits detergents">{t("brand.form.opt6")}</SelectItem>
                                                            <SelectItem value="Une gamme diversifiée de produits">{t("brand.form.opt7")}</SelectItem>
                                                            <SelectItem value="Production a grande échelle">{t("brand.form.opt8")}</SelectItem>
                                                            <SelectItem value="Services de marketing et de développement web">{t("brand.form.opt9")}</SelectItem>
                                                            <SelectItem value="Autres produits et services connexes">{t("brand.form.opt10")}</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                    <FormMessage />
                                                </FormItem>
                                            )} />

                                            <FormField control={form.control} name="description" render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>{t("brand.form.description")}</FormLabel>
                                                    <FormControl>
                                                        <Textarea
                                                            placeholder={t("brand.form.descriptionPlaceholder")}
                                                            className="resize-none h-28 bg-background/50"
                                                            {...field}
                                                        />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )} />

                                            <Button
                                                type="submit"
                                                className="w-full h-12 text-base font-medium gradient-primary text-white border-0 mt-4 gap-2"
                                                disabled={isSubmitting}
                                            >
                                                {isSubmitting ? t("brand.form.submitting") : t("brand.form.submit")}
                                                {!isSubmitting && <ArrowRight className="h-5 w-5 rtl:-scale-x-100" />}
                                            </Button>

                                            <p className="text-center text-xs text-muted-foreground">
                                                {t("brand.form.consent")}
                                            </p>
                                        </form>
                                    </Form>
                                )}
                            </div>
                        </div>
                    </div>
                </section >

            </main >

            <Footer />
        </div >
    );
};

export default Brand;
