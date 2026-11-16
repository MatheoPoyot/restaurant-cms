import type { MetadataRoute } from 'next'

import { serverUrl } from '@/reservations/context'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api'] },
    sitemap: `${serverUrl()}/sitemap.xml`,
  }
}
