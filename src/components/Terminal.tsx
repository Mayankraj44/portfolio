import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

// Same text as the original static card; segments only add colour.
const parts: { t: string; c?: string }[] = [
  { t: 'const', c: 'text-accent' },
  { t: ' developer = {\n' },
  { t: "  name: 'Mayank Raj',\n" },
  { t: "  now: 'Recro',\n" },
  { t: "  stack: ['React',\n          'React Native',\n          'TypeScript'],\n" },
  { t: "  cares: ['performance',\n          'user experience'],\n" },
  { t: '}' },
]
const total = parts.reduce((n, p) => n + p.t.length, 0)

function useTyping(enabled: boolean) {
  const [n, setN] = useState(enabled ? 0 : total)
  useEffect(() => {
    if (!enabled) { setN(total); return }
    const id = setInterval(() => setN((v) => (v >= total ? v : v + 1)), 38)
    return () => clearInterval(id)
  }, [enabled])
  return n
}

export default function Terminal() {
  const reduce = useReducedMotion()
  const typed = useTyping(!reduce)
  const done = typed >= total
  let left = typed

  const cursor = 'inline-block h-4 w-2 translate-y-0.5 bg-accent'
  return (
    <motion.div
      aria-hidden="true"
      initial={reduce ? false : { opacity: 0, y: 30, rotate: 0 }}
      animate={{ opacity: 1, y: 0, rotate: 2 }}
      transition={{ duration: 0.8, delay: 0.3 }}
      className="glass hidden overflow-hidden shadow-2xl min-[900px]:block"
    >
      <div className="flex gap-1.5 border-b border-line px-4 py-3">
        {['bg-red-400', 'bg-amber-400', 'bg-emerald-400'].map((c) => <span key={c} className={`size-2.5 rounded-full ${c}`} />)}
      </div>
      <pre className="m-0 min-h-[14.5rem] p-5 font-mono text-[.8rem] leading-7 text-muted">
        {parts.map((p, i) => {
          const shown = Math.max(0, Math.min(p.t.length, left))
          left -= p.t.length
          return shown ? <span key={i} className={p.c}>{p.t.slice(0, shown)}</span> : null
        })}
        {reduce || !done
          ? <span className={cursor} />
          : <motion.span className={cursor} animate={{ opacity: [1, 0, 1] }} transition={{ duration: 1, repeat: Infinity }} />}
      </pre>
    </motion.div>
  )
}
