import type { ReactNode } from 'react'

/** The centred glass card shared by the login and register pages, over a soft blue glow. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="relative grid min-h-full place-items-center overflow-hidden px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-brand/25 blur-3xl"
      />
      <section className="glass-strong relative w-full max-w-md rounded-3xl p-8">
        <p className="mb-6 text-sm font-semibold uppercase tracking-[0.2em] text-brand">Connectly</p>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-1 mb-6 text-sm text-ink-soft">{subtitle}</p>
        {children}
      </section>
    </main>
  )
}
