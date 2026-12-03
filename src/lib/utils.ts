import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// The admin dashboard prefixes every utility with `tw:` (see src/components/dashboard/dashboard.css).
const twMerge = extendTailwindMerge({ prefix: 'tw' })

/** shadcn/ui class helper: joins classes and lets later utilities override earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
