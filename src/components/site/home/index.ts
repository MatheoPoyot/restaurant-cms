import type { ThemeKey } from '@/fields/options'

import { JournalHome } from './JournalHome'
import { StreetHome } from './StreetHome'
import { TrattoriaHome } from './TrattoriaHome'
import type { HomeData } from './types'
import { ZenHome } from './ZenHome'

/** Themes with their own home structure; the others use DefaultHome. */
export const HOME_LAYOUTS: Partial<Record<ThemeKey, (data: HomeData) => React.ReactNode>> = {
  brasserie: JournalHome,
  street: StreetHome,
  trattoria: TrattoriaHome,
  minimal: ZenHome,
}
