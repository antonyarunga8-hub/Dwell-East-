'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container-page py-24 text-center">
      <h1 className="text-3xl font-extrabold">Something went wrong</h1>
      <p className="mx-auto mt-3 max-w-md text-muted">Please try again. If it keeps happening, contact support.</p>
      <button onClick={reset} className="mt-8 rounded-full bg-primary px-6 py-3 font-semibold text-on-primary">Try again</button>
    </div>
  );
}
