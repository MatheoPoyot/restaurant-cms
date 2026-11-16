import type { Media } from '@/payload-types'

type Size = 'thumbnail' | 'card' | 'hero'

/**
 * Payload already generated webp variants at upload time, so we serve them through srcset
 * instead of next/image: no on-the-fly resizing eating RAM on the small VPS.
 */
export function MediaImage({
  media,
  size = 'card',
  sizes = '100vw',
  className,
  priority = false,
}: {
  media?: Media | null
  size?: Size
  sizes?: string
  className?: string
  priority?: boolean
}) {
  if (!media?.url) return null
  const variants = (['thumbnail', 'card', 'hero'] as const)
    .map((name) => media.sizes?.[name])
    .filter((v): v is NonNullable<typeof v> => Boolean(v?.url && v.width))
  const main = media.sizes?.[size]?.url ?? media.url
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={main}
      srcSet={variants.length ? variants.map((v) => `${v.url} ${v.width}w`).join(', ') : undefined}
      sizes={sizes}
      alt={media.alt}
      width={media.sizes?.[size]?.width ?? media.width ?? undefined}
      height={media.sizes?.[size]?.height ?? media.height ?? undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      className={className}
    />
  )
}
