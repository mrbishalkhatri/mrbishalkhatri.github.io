import { ExternalButtonLink } from "@/components/site/ui";
import { profile, services, blogPosts } from "@/lib/site-content";
import portrait from "@/assets/bishalkhatri.jpeg.asset.json";

/** Real portfolio content on the objects carried by the workforce. */
export function PieceContent({ id }: { id: string }) {
  if (id === "nav") return <div className="pg-mini-nav"><strong>{profile.name}</strong><span><a href="/#about">About</a> · <a href="/templates">Templates</a> · <a href="/blog/automated-testing">Blog</a> · <a href={`mailto:${profile.email}`}>Contact</a></span></div>;
  if (id === "hero") return <div className="pg-mini-hero"><img src={portrait.url} alt={profile.name} /><div><small>{profile.role}</small><strong>{profile.name}</strong></div></div>;
  if (id === "subtext") return <p>{profile.tagline}</p>;
  if (id === "buttons") return <div className="pg-mini-actions"><a href={`mailto:${profile.email}`}>Let’s talk ↗</a><ExternalButtonLink href="/cv-builder" variant="ghost" className="pg-mini-link">CV Builder ↗</ExternalButtonLink></div>;
  if (id === "card1") return <a className="pg-mini-service" href={`mailto:${profile.email}`}><small>01 / SERVICES</small><strong>{services[1]?.title}</strong><p>{services[1]?.body}</p></a>;
  if (id === "card2") return <a className="pg-mini-service" href={`mailto:${profile.email}`}><small>02 / SERVICES</small><strong>{services[2]?.title}</strong><p>{services[2]?.body}</p></a>;
  if (id === "card3") return <div><small>03 / JOURNAL</small><ExternalButtonLink href="/blog/automated-testing" variant="ghost" className="pg-mini-link">{blogPosts[0]?.title} ↗</ExternalButtonLink></div>;
  if (id === "footer") return <div className="pg-mini-nav"><span>{profile.location}</span><a href={`mailto:${profile.email}`}>{profile.email} ↗</a></div>;
  return <span>RESET ↺</span>;
}