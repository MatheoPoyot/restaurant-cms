import Link from 'next/link'

/** Brand mark of the back-office: a plate and cutlery, drawn in the current text color. */
function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className="resto-mark">
      <rect width="32" height="32" rx="9" fill="var(--admin-accent)" />
      <circle cx="16" cy="16" r="8.5" stroke="var(--admin-accent-contrast)" strokeWidth="2" />
      <circle cx="16" cy="16" r="4.5" stroke="var(--admin-accent-contrast)" strokeWidth="1.5" opacity=".7" />
    </svg>
  )
}

/** Sidebar header. */
export function Brand() {
  return (
    <Link href="/admin" className="resto-brand">
      <Mark />
      <span className="resto-brand__name">Resto CMS</span>
    </Link>
  )
}

/** admin.components.graphics.Logo: login page. */
export function Logo() {
  return (
    <span className="resto-brand resto-brand--login">
      <Mark size={40} />
      <span className="resto-brand__name">Resto CMS</span>
    </span>
  )
}

/** admin.components.graphics.Icon: breadcrumb home icon. */
export function Icon() {
  return <Mark size={22} />
}
