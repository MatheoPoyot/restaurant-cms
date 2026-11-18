import type { LivePreviewConfig } from 'payload'

import { relId } from '@/access/roles'
import { serverUrl } from '@/reservations/context'

/** Admin live preview URL of a restaurant page, through /preview (checks the editor, enables drafts). */
export const previewUrl =
  (section: '' | '/news'): NonNullable<LivePreviewConfig['url']> =>
  async ({ data, req, locale }) => {
    const tenantId = relId(data?.tenant)
    if (tenantId === undefined || !data?.slug) return null
    const tenant = await req.payload.findByID({ collection: 'tenants', id: tenantId, depth: 0, req, disableErrors: true })
    if (!tenant) return null
    return `${serverUrl()}/preview?path=${encodeURIComponent(`/${tenant.slug}/${locale.code}${section}/${data.slug}`)}`
  }
