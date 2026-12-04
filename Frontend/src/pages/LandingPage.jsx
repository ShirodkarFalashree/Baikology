import React from 'react';
import Navbar from '../components/Navbar';
import HeroSection from '../components/HeroSection';
import LifeStagesSection from '../components/LifeStagesSection';
import FeaturesSection from '../components/FeaturesSection';
import HowItWorksSection from '../components/HowItWorksSection';
import PrivacySection from '../components/PrivacySection';
import FaqSection from '../components/FaqSection';
import FinalCTA from '../components/FinalCTA';
import Footer from '../components/Footer';

export default function LandingPage() {
  const handleExploreClick = () => {
    const el = document.querySelector('#explore');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[#C77F62]/25 selection:text-[var(--text-primary)] relative flex flex-col transition-colors duration-200">
      {/* Section 1: Navigation */}
      <Navbar />

      <main id="main-content" className="flex-1">
        {/* Section 2: Hero Section with life_stage_landing.png */}
        <HeroSection onExploreClick={handleExploreClick} />

        {/* Section 3: For Every Stage of Her */}
        <LifeStagesSection />

        {/* Section 4: Explore Baikology (6 Pillars) */}
        <FeaturesSection />

        {/* Section 5: How It Works */}
        <HowItWorksSection />

        {/* Section 6: Privacy & Trust + FAQs */}
        <PrivacySection />
        <FaqSection />

        {/* Section 7: Deep Tulsi Final CTA */}
        <FinalCTA />
      </main>

      {/* Section 8: Footer */}
      <Footer />
    </div>
  );
}
