import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Sparkles, Target, Users, MapPin, Calendar, Heart } from "lucide-react";
import { useTranslation } from "react-i18next";

const About = () => {
    const { t } = useTranslation();
    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />

            <main id="main-content" tabIndex={-1} className="flex-1 pt-24 pb-16">
                <div className="container max-w-5xl mx-auto px-4">

                    <div className="flex flex-col items-center text-center space-y-6 mt-8 mb-16 animate-fade-in relative z-10">
                        <div className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                            <Sparkles className="mr-2 h-4 w-4" />
                            {t("about.badge")}
                        </div>

                        <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground max-w-3xl">
                            {t("about.titlePrefix")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">{t("about.titleHighlight")}</span>.
                        </h1>

                        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
                            {t("about.intro")}
                        </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-12 items-center mb-24 relative">
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

                        <div className="space-y-6 relative z-10 animate-fade-in" style={{ animationDelay: '0.1s' }}>
                            <h2 className="text-3xl font-bold text-foreground">{t("about.missionTitle")}</h2>
                            <p className="text-lg text-muted-foreground leading-relaxed">
                                {t("about.missionP1", { year: 2026 })}
                            </p>
                            <p className="text-lg text-muted-foreground leading-relaxed">
                                {t("about.missionP2")}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 relative z-10">
                            <div className="bg-card border border-border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow">
                                <MapPin className="h-10 w-10 text-primary mb-4" />
                                <h3 className="font-semibold text-xl mb-2">{t("about.rootsTitle")}</h3>
                                <p className="text-muted-foreground">{t("about.rootsDesc")}</p>
                            </div>

                            <div className="bg-card border border-border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow">
                                <Calendar className="h-10 w-10 text-primary mb-4" />
                                <h3 className="font-semibold text-xl mb-2">{t("about.sinceTitle", { year: 2026 })}</h3>
                                <p className="text-muted-foreground">{t("about.sinceDesc")}</p>
                            </div>

                            <div className="bg-card border border-border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow sm:col-span-2">
                                <Target className="h-10 w-10 text-primary mb-4" />
                                <h3 className="font-semibold text-xl mb-2">{t("about.scratchTitle")}</h3>
                                <p className="text-muted-foreground">{t("about.scratchDesc")}</p>
                            </div>
                        </div>
                    </div>

                    {/* Value Section */}
                    <div className="bg-card border border-border rounded-3xl p-8 md:p-12 shadow-sm text-center relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />

                        <div className="relative z-10 max-w-2xl mx-auto space-y-6">
                            <Heart className="h-12 w-12 text-primary mx-auto" />
                            <h2 className="text-3xl font-bold text-foreground">{t("about.valueTitle")}</h2>
                            <p className="text-lg text-muted-foreground leading-relaxed">
                                {t("about.valueDesc")}
                            </p>
                        </div>
                    </div>

                </div>
            </main>

            <Footer />
        </div>
    );
};

export default About;
