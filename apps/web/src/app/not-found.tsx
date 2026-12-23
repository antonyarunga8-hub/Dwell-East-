import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container-page py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 text-4xl font-extrabold">We couldn't find that page</h1>
      <p className="mx-auto mt-3 max-w-md text-muted">The listing may have been removed, or the link is incorrect.</p>
      <Link href="/properties" className="mt-8 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary">Browse homes</Link>
    </div>
  );
}
