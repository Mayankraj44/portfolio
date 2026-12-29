import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

export const btn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-ink px-5 py-2 text-[.95rem] font-semibold no-underline transition-colors cursor-pointer hover:bg-ink hover:text-bg disabled:opacity-65 disabled:cursor-progress'
export const btnPrimary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-accent bg-accent px-5 py-2 text-[.95rem] font-semibold text-accent-ink no-underline transition hover:brightness-110 cursor-pointer disabled:opacity-65 disabled:cursor-progress'

export const Eyebrow = ({ children }: { children: ReactNode }) => (
  <p className="mb-4 font-mono text-[.8rem] font-medium uppercase tracking-[.08em] text-muted">{children}</p>
)

export const H2 = ({ id, children }: { id: string; children: ReactNode }) => (
  <h2 id={id} className="mb-8 text-[clamp(1.75rem,4.5vw,2.5rem)]">{children}</h2>
)

export const Section = ({ id, labelledBy, children, className = '' }: { id: string; labelledBy?: string; children: ReactNode; className?: string }) => (
  <section id={id} aria-labelledby={labelledBy} className={`py-[clamp(3.5rem,9vw,6.5rem)] ${className}`}>
    <div className="mx-auto w-[min(100%-2.5rem,1080px)]">{children}</div>
  </section>
)

export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, delay }}
    >
      {children}
    </motion.div>
  )
}
