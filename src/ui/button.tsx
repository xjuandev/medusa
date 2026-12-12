import type { ButtonHTMLAttributes } from 'react'

// The app's buttons. `buttonClass` also styles links that look like buttons.
//
//   primary    the one main action of a screen (indigo)
//   secondary  other actions (white with a thin border)
//   ghost      quiet actions inside text or cards
//   inverse    a main action on the dark interview stage
//   outline-inverse  other actions on the dark stage

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'inverse' | 'outline-inverse'

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-electric ' +
  'disabled:cursor-not-allowed disabled:opacity-40'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white shadow-sm hover:bg-brand-electric',
  secondary: 'bg-surface text-ink ring-1 ring-ink/15 hover:bg-ink/5',
  ghost: 'text-brand hover:bg-brand/10',
  inverse: 'bg-white text-ink hover:bg-white/90',
  'outline-inverse': 'text-white/90 ring-1 ring-white/25 hover:bg-white/10',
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
