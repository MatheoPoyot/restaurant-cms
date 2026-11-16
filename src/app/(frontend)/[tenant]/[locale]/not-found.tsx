import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="container-site py-24 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-4">Page introuvable · Page not found</p>
      <p className="mt-6">
        <Link href="/" className="underline">
          ← Accueil / Home
        </Link>
      </p>
    </div>
  )
}
