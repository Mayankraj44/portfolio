import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

const links = [['Work', 'work'], ['About', 'about'], ['Experience', 'experience'], ['Resume', 'resume'], ['Contact', 'contact']] as const

const ids = links.map((l) => l[1])

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'dark')
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('theme', next) } catch { /* storage unavailable */ }
    setTheme(next)
  }
  return [theme, toggle] as const
}

function useActive(ids: readonly string[]) {
  const [active, setActive] = useState('')
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    ids.forEach((id) => { const n = document.getElementById(id); if (n) io.observe(n) })
    return () => io.disconnect()
  }, [ids])
  return active
}

export default function Header() {
  const [theme, toggle] = useTheme()
  const active = useActive(ids)
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex min-h-14 w-[min(100%-2.5rem,1080px)] flex-wrap items-center justify-between gap-x-3">
        <a href="#top" aria-label="Mayank Raj, home" className="font-serif text-lg font-bold tracking-tight no-underline">
          mayank<span className="text-accent">.</span>raj
        </a>
        <nav aria-label="Primary" className="order-last w-full overflow-x-auto py-1 sm:order-none sm:w-auto">
          <ul className="m-0 flex list-none justify-between gap-0.5 p-0 sm:gap-1">
            {links.map(([label, id]) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={active === id ? 'true' : undefined}
                  className={`relative inline-block rounded-full px-2 py-1.5 text-[.82rem] sm:px-2.5 sm:text-[.9rem] no-underline transition-colors hover:text-ink ${active === id ? 'text-ink' : 'text-muted'}`}>
                  {active === id && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full border border-line bg-surface" />}
                  <span className="relative">{label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <button type="button" onClick={toggle} aria-label="Toggle colour theme"
          className="grid size-10 flex-none cursor-pointer place-items-center rounded-full border-[1.5px] border-line text-ink hover:border-ink">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {theme === 'dark'
              ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
              : <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />}
          </svg>
        </button>
      </div>
    </header>
  )
}
