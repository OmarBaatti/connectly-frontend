import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'ghost' | 'danger'

const STYLES: Record<Variant, string> = {
  primary: 'bg-brand text-brand-ink hover:brightness-110',
  ghost: 'border border-edge text-ink hover:bg-white/10',
  danger: 'border border-danger/60 text-danger hover:bg-danger/10',
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${STYLES[variant]} ${className}`}
      {...props}
    />
  )
}

/** The line under a form: an error in red, or a confirmation in the accent colour. */
export function FormMessage({ error, success }: { error?: string | null; success?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    )
  }
  return success ? (
    <p role="status" className="text-sm text-brand">
      {success}
    </p>
  ) : null
}
