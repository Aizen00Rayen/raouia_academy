import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import WhySection from "@/components/WhySection";
import SocialProof from "@/components/SocialProof";
import PopularCourses from "@/components/PopularCourses";
import LessonsStrip from "@/components/LessonsStrip";
import CTASection from "@/components/CTASection";
import OffersSection from "@/components/OffersSection";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main id="main-content" tabIndex={-1}>
        <HeroSection />
        <WhySection />
        <LessonsStrip />
        <OffersSection />
        <SocialProof />
        <PopularCourses />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
