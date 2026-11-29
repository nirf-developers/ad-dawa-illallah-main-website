import Navbar from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";

/** Public (brand) site chrome. Fonts, theme, i18n and toasts come from the root layout. */
export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}
