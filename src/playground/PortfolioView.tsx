import { About } from "@/components/home/About";
import { Achievements } from "@/components/home/Achievements";
import { Services } from "@/components/home/Services";
import { Testimonials } from "@/components/home/Testimonials";
import { BlogTeaser } from "@/components/home/BlogTeaser";
import { Contact } from "@/components/home/Contact";
import { profile } from "@/lib/site-content";

/** Reuses original portfolio sections; nothing on the homepage is changed. */
export function PortfolioView() {
  return <div className="pg-portfolio dark bg-background text-foreground">
    <section className="pg-portfolio-intro"><span>BISHAL KHATRI / PORTFOLIO</span><h1>{profile.name}</h1><p>{profile.intro}</p></section>
    <About /><Services /><Achievements /><Testimonials /><BlogTeaser /><Contact />
  </div>;
}