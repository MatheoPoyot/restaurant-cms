// pnpm seed: fills an empty database with the 3 demo restaurants.
import config from '@payload-config'
import { getPayload } from 'payload'

import { seed } from './index'

if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
  console.error('Refusing to seed a production database without --force')
  process.exit(1)
}
const payload = await getPayload({ config })
await seed(payload)
process.exit(0)
