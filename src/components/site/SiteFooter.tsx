import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react'
import Link from 'next/link'

import { cityOf, directionsUrl, navLinks, statusText, telHref, type Site } from '@/lib/site'

import { OpenStatus } from './OpenStatus'

export function SiteFooter({ site }: { site: Site }) {
  const { settings: s, tenant, t, base } = site
  const directions = directionsUrl(s)
  const linkClass = 'inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline'

  return (
    <footer className="site-footer on-dark mt-24 bg-night text-cream dark:border-t dark:border-line">
      <div className="container-site py-14 lg:py-20">
        <p className="font-display text-[clamp(2.75rem,11vw,6rem)] leading-[0.95]">{tenant.name}</p>
        {s.cuisine || cityOf(s.address) ? (
          <p className="kicker mt-4 text-cream/70">{[s.cuisine, cityOf(s.address)].filter(Boolean).join(' · ')}</p>
        ) : null}

        <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          <section aria-labelledby="footer-contact">
            <h2 id="footer-contact" className="kicker font-sans text-cream/60">
              {t.info.contact}
            </h2>
            <ul className="mt-4 space-y-1">
              {s.address ? (
                <li>
                  {directions ? (
                    <a href={directions} className={`${linkClass} items-start py-2`} rel="noopener">
                      <MapPin aria-hidden className="mt-1 size-4 shrink-0" />
                      <span className="whitespace-pre-line">{s.address}</span>
                    </a>
                  ) : (
                    <p className="whitespace-pre-line">{s.address}</p>
                  )}
                </li>
              ) : null}
              {s.phone ? (
                <li>
                  <a href={telHref(s.phone)} className={linkClass}>
                    <Phone aria-hidden className="size-4" /> {s.phone}
                  </a>
                </li>
              ) : null}
              {s.email ? (
                <li>
                  <a href={`mailto:${s.email}`} className={`${linkClass} [overflow-wrap:anywhere]`}>
                    <Mail aria-hidden className="size-4 shrink-0" /> {s.email}
                  </a>
                </li>
              ) : null}
            </ul>
          </section>

          <section aria-labelledby="footer-hours">
            <h2 id="footer-hours" className="kicker font-sans text-cream/60">
              {t.info.hours}
            </h2>
            <OpenStatus status={statusText(site)} className="mt-4" />
            <p>
              <Link href={`${base}/info`} className={linkClass}>
                {t.info.title} <ArrowUpRight aria-hidden className="size-4" />
              </Link>
            </p>
          </section>

          <nav aria-labelledby="footer-nav">
            <h2 id="footer-nav" className="kicker font-sans text-cream/60">
              {t.mainNav}
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-6">
              {[...navLinks(site), ...(site.settings.reservations?.enabled ? [{ href: `${site.base}/book`, label: site.t.nav.book }] : [])].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <p className="mt-14 border-t border-cream/15 pt-6 text-sm text-cream/70">
          © {new Date().getFullYear()} {tenant.name}
        </p>
      </div>
    </footer>
  )
}
