import type { ButtonHTMLAttributes } from 'react'

// The app's buttons. `buttonClass` also styles links that look like buttons.
//
//   primary    the one main action of a screen (indigo)
//   secondary  other actions (flat gray)
//   ghost      quiet actions inside text or cards
//   inverse    a main action on dark backgrounds
//   outline-inverse  other actions on dark backgrounds (flat, translucent)

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'inverse' | 'outline-inverse'

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-electric ' +
  'disabled:cursor-not-allowed disabled:opacity-40'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white shadow-sm hover:bg-brand-electric',
  secondary: 'bg-ink/5 text-ink hover:bg-ink/10',
  ghost: 'text-brand hover:bg-brand/10',
  inverse: 'bg-white text-ink hover:bg-white/90',
  'outline-inverse': 'bg-white/10 text-white hover:bg-white/15',
}

const SIZES = { md: 'px-5 py-2.5 text-sm', lg: 'px-7 py-3.5 text-base' }

export function buttonClass(variant: ButtonVariant = 'primary', size: keyof typeof SIZES = 'md') {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: keyof typeof SIZES }) {
  return <button type="button" className={`${buttonClass(variant, size)} ${className}`} {...props} />
}
