import type { Payload } from 'payload'
import sharp from 'sharp'

import type { Locale } from '@/i18n/locales'
import type { Dish, RestaurantSetting } from '@/payload-types'
import { addDays, dayInZone, weekdayOf } from '@/reservations/slots'

import { RESTAURANTS, type SeedRestaurant } from './data'

/** Deterministic pseudo-random numbers (mulberry32), so the demo images are the same on every seed. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const FOOD = ['#c2552f', '#e3a23b', '#7a8f3a', '#5c7a2e', '#a8432f', '#d9c27a', '#8b5a3c', '#efe3c8']

/** Illustrated top-down plate on a table tinted with the restaurant color (no download, no font). */
async function placeholder(color: string, seed: number, width = 1600, height = 1000): Promise<Buffer> {
  const rnd = random(seed)
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)]
  const size = Math.min(width, height)
  // Wide pictures (covers) keep the plate on the right, clear of the headline on top of it.
  const cx = width > height * 1.2 ? width * (0.66 + rnd() * 0.1) : width * (0.38 + rnd() * 0.24)
  const cy = height * (0.42 + rnd() * 0.16)
  const plate = size * 0.36
  const food = Array.from({ length: 4 + Math.floor(rnd() * 4) }, () => {
    const a = rnd() * Math.PI * 2
    const d = rnd() * plate * 0.38
    return `<ellipse cx="${(cx + Math.cos(a) * d).toFixed(0)}" cy="${(cy + Math.sin(a) * d).toFixed(0)}" rx="${(plate * (0.12 + rnd() * 0.16)).toFixed(0)}" ry="${(plate * (0.08 + rnd() * 0.12)).toFixed(0)}" transform="rotate(${(rnd() * 180).toFixed(0)} ${cx.toFixed(0)} ${cy.toFixed(0)})" fill="${pick(FOOD)}"/>`
  }).join('')
  const herbs = Array.from({ length: 14 }, () => {
    const a = rnd() * Math.PI * 2
    const d = rnd() * plate * 0.5
    return `<circle cx="${(cx + Math.cos(a) * d).toFixed(0)}" cy="${(cy + Math.sin(a) * d).toFixed(0)}" r="${(size * 0.006 + rnd() * size * 0.006).toFixed(1)}" fill="#3f6b2a" opacity=".85"/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs>
      <radialGradient id="table" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#14110e"/></radialGradient>
      <radialGradient id="dish" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#e9e1d3"/></radialGradient>
      <filter id="blur"><feGaussianBlur stdDeviation="${(size * 0.02).toFixed(0)}"/></filter>
      <filter id="soft"><feGaussianBlur stdDeviation="${(size * 0.004).toFixed(1)}"/></filter>
    </defs>
    <rect width="100%" height="100%" fill="url(#table)"/>
    <rect x="${(width * (rnd() > 0.5 ? 0.04 : 0.72)).toFixed(0)}" y="${(height * 0.08).toFixed(0)}" width="${(width * 0.22).toFixed(0)}" height="${(height * 0.84).toFixed(0)}" rx="12" fill="#f3ece0" opacity=".14"/>
    <circle cx="${(cx + size * 0.02).toFixed(0)}" cy="${(cy + size * 0.035).toFixed(0)}" r="${plate.toFixed(0)}" fill="#000" opacity=".45" filter="url(#blur)"/>
    <circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${plate.toFixed(0)}" fill="url(#dish)"/>
    <circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${(plate * 0.72).toFixed(0)}" fill="none" stroke="#d8cdb9" stroke-width="${(size * 0.004).toFixed(1)}"/>
    <g filter="url(#soft)">${food}</g>${herbs}
    <circle cx="${(cx + plate * 1.45).toFixed(0)}" cy="${(cy - plate * 0.55).toFixed(0)}" r="${(plate * 0.32).toFixed(0)}" fill="#f6f1e9" opacity=".9"/>
    <circle cx="${(cx + plate * 1.45).toFixed(0)}" cy="${(cy - plate * 0.55).toFixed(0)}" r="${(plate * 0.24).toFixed(0)}" fill="${color}" opacity=".55"/>
  </svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}

const paragraphs = (texts: string[]) => ({
  root: {
    type: 'root',
    format: '' as const,
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: texts.map((text) => ({
      type: 'paragraph',
      format: '' as const,
      indent: 0,
      version: 1,
      direction: 'ltr' as const,
      textFormat: 0,
      textStyle: '',
      children: [{ type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 }],
    })),
  },
})

type Ctx = { payload: Payload; tenant: number; imageSeed: number; color: string }

async function upload(ctx: Ctx, alt: Partial<Record<Locale, string>>, size?: [number, number]) {
  const data = await placeholder(ctx.color, ctx.imageSeed++, ...(size ?? []))
  const doc = await ctx.payload.create({
    collection: 'media',
    data: { tenant: ctx.tenant, alt: alt.fr! },
    file: { data, mimetype: 'image/png', name: `seed-${ctx.tenant}-${ctx.imageSeed}.png`, size: data.length },
    locale: 'fr',
  })
  await translate(ctx.payload, 'media', doc.id, alt, (alt) => ({ alt }))
  return doc.id
}

/** Writes the non-French values of localized fields. */
async function translate<T>(
  payload: Payload,
  collection: 'media' | 'dishes' | 'menus' | 'set-menus' | 'posts' | 'pages' | 'restaurant-settings',
  id: number,
  values: Partial<Record<Locale, T>>,
  toData: (value: T) => Record<string, unknown>,
) {
  for (const [locale, value] of Object.entries(values) as [Locale, T][]) {
    if (locale === 'fr' || value === undefined) continue
    await payload.update({ collection, id, locale, data: toData(value) as never, context: { skipEmails: true } })
  }
}

async function seedRestaurant(payload: Payload, r: SeedRestaurant, index: number, password: string) {
  const tenant = await payload.create({ collection: 'tenants', data: { name: r.name, slug: r.slug, status: 'active' } })
  const ctx: Ctx = { payload, tenant: tenant.id, imageSeed: index * 100, color: r.color }

  for (const role of ['owner', 'editor', 'staff'] as const) {
    await payload.create({
      collection: 'users',
      data: { email: `${role}@${r.slug}.test`, password, name: `${role} ${r.name}`, tenants: [{ tenant: tenant.id, role }] },
    })
  }

  const cover = await upload(ctx, r.coverAlt)
  const gallery = [await upload(ctx, r.coverAlt, [800, 800]), await upload(ctx, r.coverAlt, [800, 800]), await upload(ctx, r.coverAlt, [800, 800])]
  const settings = await payload.create({
    collection: 'restaurant-settings',
    locale: 'fr',
    data: {
      tenant: tenant.id,
      cuisine: r.cuisine.fr,
      tagline: r.tagline.fr,
      about: r.about.fr,
      cover,
      gallery,
      primaryColor: r.color,
      font: r.font,
      theme: r.theme,
      address: r.address,
      phone: r.phone,
      email: `contact@${r.slug}.test`,
      latitude: r.coords[0],
      longitude: r.coords[1],
      timezone: 'Europe/Paris',
      services: r.services.map((s) => ({ ...s, label: s.label.fr })),
      closures: [{ from: '2026-12-24', to: '2026-12-26', reason: 'Noël' }],
      enabledLocales: r.locales,
      defaultLocale: 'fr',
      reservations: {
        enabled: true,
        mode: r.mode,
        slotMinutes: r.slotMinutes,
        capacityPerSlot: r.capacity,
        maxPartySize: 8,
        minNoticeHours: 2,
        maxDaysAhead: 60,
        notificationEmail: `owner@${r.slug}.test`,
      },
    },
  })
  for (const locale of r.locales.filter((l) => l !== 'fr')) {
    const fresh = await payload.findByID({ collection: 'restaurant-settings', id: settings.id, locale, depth: 0 })
    await payload.update({
      collection: 'restaurant-settings',
      id: settings.id,
      locale,
      data: {
        cuisine: r.cuisine[locale] ?? r.cuisine.fr,
        tagline: r.tagline[locale],
        about: r.about[locale],
        // Array rows keep their ids so only the label changes for this locale.
        services: (fresh.services ?? []).map((s, i) => ({ ...s, label: r.services[i].label[locale] ?? s.label })),
      } satisfies Partial<RestaurantSetting>,
    })
  }

  const dishes = new Map<string, number>()
  for (const d of r.dishes) {
    const image = d.photo ? await upload(ctx, { fr: d.name.fr, en: d.name.en }, [800, 600]) : undefined
    const doc = await payload.create({
      collection: 'dishes',
      locale: 'fr',
      data: {
        tenant: tenant.id,
        name: d.name.fr,
        description: d.description.fr,
        image,
        prices: d.prices.map((p) => ({ amount: p.amount, label: p.label?.fr })),
        extras: d.extras?.map((e) => ({ amount: e.amount, label: e.label.fr })),
        allergens: d.allergens as Dish['allergens'],
        diets: d.diets as Dish['diets'],
        available: true,
      },
    })
    const fresh = await payload.findByID({ collection: 'dishes', id: doc.id, depth: 0 })
    for (const locale of r.locales.filter((l) => l !== 'fr')) {
      await payload.update({
        collection: 'dishes',
        id: doc.id,
        locale,
        data: {
          name: d.name[locale] ?? d.name.fr,
          description: d.description[locale] ?? d.description.fr,
          prices: fresh.prices.map((p, i) => ({ ...p, label: d.prices[i].label?.[locale] ?? d.prices[i].label?.fr })),
          extras: fresh.extras?.map((e, i) => ({ ...e, label: d.extras![i].label[locale] ?? d.extras![i].label.fr })),
        },
      })
    }
    dishes.set(d.key, doc.id)
  }

  for (const [order, m] of r.menus.entries()) {
    const doc = await payload.create({
      collection: 'menus',
      locale: 'fr',
      data: {
        tenant: tenant.id,
        title: m.title.fr,
        order,
        days: m.days,
        from: m.from,
        until: m.until,
        sections: m.sections.map((s) => ({ title: s.title.fr, dishes: s.dishes.map((k) => dishes.get(k)!) })),
      },
    })
    const fresh = await payload.findByID({ collection: 'menus', id: doc.id, depth: 0 })
    await translate(payload, 'menus', doc.id, Object.fromEntries(r.locales.map((l) => [l, l])), (locale) => ({
      title: m.title[locale as Locale] ?? m.title.fr,
      sections: (fresh.sections ?? []).map((s, i) => ({ ...s, title: m.sections[i].title[locale as Locale] ?? m.sections[i].title.fr })),
    }))
  }

  const today = dayInZone(new Date(), 'Europe/Paris')
  const setMenu = await payload.create({
    collection: 'set-menus',
    locale: 'fr',
    data: {
      tenant: tenant.id,
      name: r.setMenu.name.fr,
      description: r.setMenu.description.fr,
      price: r.setMenu.price,
      courses: r.setMenu.courses.map((c) => ({ title: c.title.fr, choices: c.dishes.map((k) => dishes.get(k)!) })),
      validFrom: today,
      validUntil: addDays(today, 90),
    },
  })
  const freshSet = await payload.findByID({ collection: 'set-menus', id: setMenu.id, depth: 0 })
  await translate(payload, 'set-menus', setMenu.id, Object.fromEntries(r.locales.map((l) => [l, l])), (locale) => ({
    name: r.setMenu.name[locale as Locale] ?? r.setMenu.name.fr,
    description: r.setMenu.description[locale as Locale] ?? r.setMenu.description.fr,
    courses: (freshSet.courses ?? []).map((c, i) => ({ ...c, title: r.setMenu.courses[i].title[locale as Locale] ?? r.setMenu.courses[i].title.fr })),
  }))

  for (const [i, p] of r.posts.entries()) {
    const postCover = await upload(ctx, { fr: p.title.fr, en: p.title.en })
    const eventStart = p.kind === 'event' ? new Date(`${addDays(today, 10 + i * 7)}T18:30:00Z`).toISOString() : undefined
    const doc = await payload.create({
      collection: 'posts',
      locale: 'fr',
      data: {
        tenant: tenant.id,
        title: p.title.fr,
        slug: p.slug,
        kind: p.kind,
        excerpt: p.excerpt.fr,
        content: paragraphs(p.body.fr),
        cover: postCover,
        eventStart,
        eventEnd: eventStart ? new Date(new Date(eventStart).getTime() + 3 * 3_600_000).toISOString() : undefined,
        publishedAt: new Date(Date.now() - (i + 1) * 86_400_000).toISOString(),
        _status: 'published',
      },
    })
    await translate(payload, 'posts', doc.id, Object.fromEntries(r.locales.map((l) => [l, l])), (locale) => ({
      title: p.title[locale as Locale] ?? p.title.fr,
      excerpt: p.excerpt[locale as Locale] ?? p.excerpt.fr,
      content: paragraphs(p.body[locale as Locale] ?? p.body.fr),
      _status: 'published',
    }))
  }

  const page = await payload.create({
    collection: 'pages',
    locale: 'fr',
    data: {
      tenant: tenant.id,
      title: 'Privatisation',
      slug: 'privatisation',
      content: paragraphs([`${r.name} peut être privatisé pour vos événements, de 15 à 60 personnes.`, 'Contactez-nous pour un devis.']),
      showInNav: true,
      _status: 'published',
    },
  })
  await translate(payload, 'pages', page.id, { en: 'en' }, () => ({
    title: 'Private hire',
    content: paragraphs([`${r.name} can be booked for private events, from 15 to 60 guests.`, 'Contact us for a quote.']),
    _status: 'published',
  }))

  // 60 days of past services, so the statistics screen has something to show.
  const rnd = random(index * 7919)
  const outcomes = ['seated', 'seated', 'seated', 'seated', 'seated', 'seated', 'seated', 'no-show', 'cancelled'] as const
  const names = ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon']
  for (let back = 60; back >= 1; back--) {
    const day = addDays(today, -back)
    for (const service of r.services) {
      if (!service.days.includes(weekdayOf(day))) continue
      const tables = 2 + Math.floor(rnd() * 5)
      for (let k = 0; k < tables; k++) {
        await payload.create({
          collection: 'reservations',
          data: {
            tenant: tenant.id,
            day,
            time: service.opens,
            partySize: 1 + Math.floor(rnd() * 5),
            name: `${names[Math.floor(rnd() * names.length)]} (démo)`,
            status: outcomes[Math.floor(rnd() * outcomes.length)],
            source: rnd() < 0.7 ? 'online' : 'staff',
            locale: 'fr',
          },
          context: { skipEmails: true },
        })
      }
    }
  }

  // A few bookings so the admin and the iCal feed are not empty.
  const guests = [
    ['Camille Martin', 2, 'confirmed'],
    ['Lucas Bernard', 4, 'pending'],
    ['Emma Dubois', 3, 'confirmed'],
  ] as const
  for (const [i, [name, partySize, status]] of guests.entries()) {
    const day = addDays(today, i + 2)
    const service = r.services.find((s) => s.days.length) ?? r.services[0]
    await payload.create({
      collection: 'reservations',
      data: {
        tenant: tenant.id,
        day,
        time: service.opens,
        partySize,
        name,
        email: `${name.split(' ')[0].toLowerCase()}@example.test`,
        status,
        source: 'online',
        locale: 'fr',
      },
      context: { skipEmails: true },
    })
  }
}

/** Idempotent: does nothing if a restaurant already exists. */
export async function seed(payload: Payload): Promise<void> {
  const password = process.env.SEED_PASSWORD
  if (!password || password.length < 10) throw new Error('Set SEED_PASSWORD (10+ characters) to seed demo accounts')
  const existing = await payload.count({ collection: 'tenants' })
  if (existing.totalDocs > 0) {
    payload.logger.info('Seed skipped: restaurants already exist')
    return
  }
  payload.logger.info('Seeding demo data…')
  await payload.create({
    collection: 'users',
    data: { email: 'admin@demo.test', password, name: 'Super admin', isSuperAdmin: true },
  })
  for (const [i, r] of RESTAURANTS.entries()) {
    await seedRestaurant(payload, r, i + 1, password)
    payload.logger.info(`  ✓ ${r.name}`)
  }
  payload.logger.info('Seed done. Accounts: admin@demo.test, {owner,editor,staff}@<slug>.test')
}
