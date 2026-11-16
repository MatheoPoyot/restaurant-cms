import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="container-site flex min-h-[70dvh] flex-col justify-center py-24">
      <p className="kicker text-ink-soft">Erreur · Error 404</p>
      <h1 className="mt-4 text-[clamp(3rem,14vw,8rem)] leading-[0.9]">Page introuvable</h1>
      <p className="mt-4 text-lg text-ink-soft" lang="en">
        Page not found
      </p>
      <p className="mt-10">
        <Link href="/" className="btn">
          ← Accueil · Home
        </Link>
      </p>
    </div>
  )
}
