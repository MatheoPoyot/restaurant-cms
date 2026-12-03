import path from 'path'
import { fileURLToPath } from 'url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { getTenantFromCookie } from '@payloadcms/plugin-multi-tenant/utilities'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { fr } from '@payloadcms/translations/languages/fr'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { isSuperAdmin, tenantsWithRole } from './access/roles'
import { Dishes } from './collections/Dishes'
import { Media } from './collections/Media'
import { Menus } from './collections/Menus'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Reservations } from './collections/Reservations'
import { RestaurantSettings } from './collections/RestaurantSettings'
import { SetMenus } from './collections/SetMenus'
import { TENANT_SCOPED, Tenants } from './collections/Tenants'
import { tenantRoleField, Users } from './collections/Users'
import { Waitlist } from './collections/Waitlist'
import { LOCALE_LABELS, LOCALES } from './i18n/locales'
import { health } from './endpoints/health'
import { jobs } from './jobs'
import { migrations } from './migrations'
import type { Config, User } from './payload-types'
import { seed } from './seed'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const required = (name: string): string => {
  const value = process.env[name]
  if (!value) throw new Error(`Missing environment variable ${name} (see .env.example)`)
  return value
}

const serverURL = (process.env.SERVER_URL ?? 'http://localhost:3000').replace(/\/$/, '')
const smtpPort = Number(process.env.SMTP_PORT ?? 587)

export default buildConfig({
  serverURL,
  // Only our own origin may call the API with the admin's cookies.
  cors: [serverURL],
  csrf: [serverURL],
  secret: required('PAYLOAD_SECRET'),
  admin: {
    user: Users.slug,
    meta: { titleSuffix: ' – Restaurant CMS' },
    livePreview: {
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 390, height: 844 },
        { label: 'Tablette', name: 'tablet', width: 768, height: 1024 },
        { label: 'Ordinateur', name: 'desktop', width: 1280, height: 800 },
      ],
    },
    components: {
      views: {
        service: { Component: '/components/admin/ServiceView#ServiceView', path: '/service' },
        stats: { Component: '/components/admin/StatsView#StatsView', path: '/stats' },
        // The /admin home: KPIs, charts, bookings to handle, menu and content (shadcn/ui).
        dashboard: { Component: '/components/dashboard/DashboardView#DashboardView' },
      },
      // Sidebar with sections and icons (also lists the custom screens), brand mark and login welcome.
      Nav: '/components/admin/Nav#Nav',
      graphics: { Logo: '/components/admin/graphics#Logo', Icon: '/components/admin/graphics#Icon' },
      beforeLogin: ['/components/admin/LoginWelcome#LoginWelcome'],
    },
    importMap: { baseDir: path.resolve(dirname) },
  },
  collections: [Tenants, Users, RestaurantSettings, Media, Dishes, Menus, SetMenus, Posts, Pages, Reservations, Waitlist],
  editor: lexicalEditor(),
  localization: {
    locales: LOCALES.map((code) => ({ code, label: LOCALE_LABELS[code] })),
    defaultLocale: 'fr',
    fallback: true,
    // The admin only offers the languages of the restaurant picked in the sidebar; the super-admin keeps all.
    // Not a security boundary: a restaurant's languages are public on its site anyway.
    filterAvailableLocales: async ({ locales, req }) => {
      const tenant = getTenantFromCookie(req.headers, 'number')
      if (!req.user || isSuperAdmin(req.user as User) || typeof tenant !== 'number') return locales
      const { docs } = await req.payload.find({
        collection: 'restaurant-settings',
        where: { tenant: { equals: tenant } },
        select: { enabledLocales: true },
        limit: 1,
        depth: 0,
        req,
      })
      const enabled: string[] = docs[0]?.enabledLocales ?? []
      return enabled.length ? locales.filter((l) => enabled.includes(l.code)) : locales
    },
  },
  i18n: { supportedLanguages: { fr, en }, fallbackLanguage: 'fr' },
  // The site reads data through the Local API and the admin uses REST: GraphQL would only add attack surface.
  graphQL: { disable: true },
  upload: { limits: { fileSize: 5 * 1024 * 1024 } },
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    pool: { connectionString: required('DATABASE_URL'), max: 10 },
    // Dev syncs the schema automatically; production applies src/migrations at startup.
    // After changing a collection: pnpm payload migrate:create <name>, and commit the file.
    prodMigrations: migrations,
  }),
  // Without SMTP settings Payload just logs emails to the console.
  email: process.env.SMTP_HOST
    ? nodemailerAdapter({
        defaultFromAddress: process.env.SMTP_FROM ?? 'reservations@example.com',
        defaultFromName: process.env.SMTP_FROM_NAME ?? 'Restaurant CMS',
        transportOptions: {
          host: process.env.SMTP_HOST,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
        },
      })
    : undefined,
  endpoints: [health],
  jobs,
  // Docker demo: SEED_ON_INIT=true fills an empty database at startup (no-op once data exists).
  onInit: async (payload) => {
    if (process.env.SEED_ON_INIT === 'true') await seed(payload)
  },
  sharp,
  plugins: [
    multiTenantPlugin<Config>({
      collections: Object.fromEntries(
        TENANT_SCOPED.map((slug) => [slug, slug === 'restaurant-settings' ? { isGlobal: true } : {}]),
      ),
      // Done by Tenants' beforeDelete hook instead (see there why).
      cleanupAfterTenantDelete: false,
      tenantsArrayField: {
        includeDefaultField: true,
        rowFields: [tenantRoleField],
        // Memberships are edited by super-admins and owners; Users.ts checks which restaurants.
        arrayFieldAccess: {
          create: ({ req: { user } }) => isSuperAdmin(user as User) || tenantsWithRole(user as User, 'owner').length > 0,
          update: ({ req: { user } }) => isSuperAdmin(user as User) || tenantsWithRole(user as User, 'owner').length > 0,
        },
      },
      userHasAccessToAllTenants: (user) => isSuperAdmin(user),
      i18n: {
        translations: {
          fr: {
            'nav-tenantSelector-label': 'Restaurant',
            'field-assignedTenant-label': 'Restaurant',
            'assign-tenant-button-label': 'Changer de restaurant',
            'assign-tenant-modal-title': 'Changer « {{title}} » de restaurant',
          },
        },
      },
    }),
    // French labels for the multi-tenant plugin's membership field on users (the plugin has no option for them).
    (config) => {
      const users = config.collections?.find((c) => c.slug === 'users')
      const field = users?.fields.find((f) => 'name' in f && f.name === 'tenants')
      if (field?.type === 'array') {
        field.label = 'Restaurants'
        field.labels = { singular: 'Restaurant', plural: 'Restaurants' }
        const tenant = field.fields.find((f) => 'name' in f && f.name === 'tenant')
        if (tenant?.type === 'relationship') tenant.label = 'Restaurant'
      }
      return config
    },
    seoPlugin({
      collections: ['pages', 'posts'],
      uploadsCollection: 'media',
      generateTitle: ({ doc }) => doc?.title,
      generateDescription: ({ doc }) => doc?.excerpt,
      fields: ({ defaultFields }) =>
        defaultFields.map((field) =>
          'name' in field && (field.name === 'title' || field.name === 'description') ? { ...field, localized: true } : field,
        ),
    }),
  ],
})
