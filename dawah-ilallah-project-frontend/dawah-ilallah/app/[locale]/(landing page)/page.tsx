import HeroCarousel from '@/components/landing/hero-carousel';
import MissionSection from '@/components/landing/mission-section';
import AboutCards from '@/components/landing/about-cards';
import ImpactSection from '@/components/landing/impact-section';
import CoursesSection from '@/components/landing/courses-section';
import ActivitiesCarousel from '@/components/landing/activities-carousel';
import EventsSection from '@/components/landing/events-section';
import BranchesCarousel from '@/components/landing/branches-carousel';
import PhotoGallery from '@/components/landing/photo-gallery';
import DonateCta from '@/components/landing/donate-cta';

export default function LandingPage() {
    return (
        <div className="min-h-screen">
            <HeroCarousel />
            <MissionSection />
            <AboutCards />
            <ImpactSection />
            <CoursesSection />
            <ActivitiesCarousel />
            <EventsSection />
            <BranchesCarousel />
            <PhotoGallery />
            <DonateCta />
        </div>
    );
}
