import { type PostgresAdapter, sql } from '@payloadcms/db-postgres'
import type { Endpoint } from 'payload'

/**
 * GET /api/health: 200 when the app can reach its database, 503 otherwise. No detail in the
 * body (public endpoint). Used by the Docker healthcheck, deploy.sh and the uptime workflow.
 */
export const health: Endpoint = {
  path: '/health',
  method: 'get',
  handler: async (req) => {
    const headers = { 'Cache-Control': 'no-store' }
    try {
      await (req.payload.db as unknown as PostgresAdapter).drizzle.execute(sql`select 1`)
      return Response.json({ ok: true }, { headers })
    } catch (err) {
      req.payload.logger.error({ err }, 'Health check failed')
      return Response.json({ ok: false }, { status: 503, headers })
    }
  },
}
