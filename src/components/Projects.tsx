import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { projects, type Project } from '../data'
import { Eyebrow, H2, Reveal, Section, btnPrimary } from './ui'

function Dialog({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (project && !d.open) { d.showModal(); d.scrollTop = 0; document.body.classList.add('lock') }
  }, [project])
  const handleClose = () => { document.body.classList.remove('lock'); onClose() }
  return (
    <dialog ref={ref} aria-labelledby="dlg-t" onClose={handleClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-1.5rem,720px)] overflow-auto rounded-2xl border border-line bg-bg p-0 text-ink">
      <button type="button" aria-label="Close case study" onClick={() => ref.current?.close()}
        className="sticky top-3 float-right mr-3 mt-3 grid size-10 cursor-pointer place-items-center rounded-full border-[1.5px] border-line bg-bg hover:border-ink">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
      </button>
      {project && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="p-[clamp(1.25rem,4vw,2.25rem)]">
          <span className="font-mono text-[.78rem] uppercase tracking-wide text-muted">{project.role}</span>
          <h3 id="dlg-t" className="mb-4 mt-1 text-[clamp(1.6rem,4vw,2.1rem)]">{project.title}</h3>
          {([['Problem', project.problem], ['Approach', project.approach], ['Impact', project.impact]] as const).map(([h, t]) => (
            <div key={h}>
              <h4 className="mb-1 mt-6 font-mono text-[.8rem] font-semibold uppercase tracking-[.08em] text-accent">{h}</h4>
              <p className="m-0 text-muted">{t}</p>
            </div>
          ))}
          <div className="mt-7 flex flex-wrap gap-3">
            {project.links.length
              ? project.links.map((l) => <a key={l.href} className={btnPrimary} href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>)
              : <p className="m-0 text-muted">Internal work: code and demo are not public. Happy to walk through it in an interview.</p>}
          </div>
        </motion.div>
      )}
    </dialog>
  )
}

export default function Projects() {
  const [open, setOpen] = useState<Project | null>(null)
  const last = useRef<HTMLElement | null>(null)
  return (
    <Section id="work" labelledBy="work-h">
      <Eyebrow>Selected work</Eyebrow>
      <H2 id="work-h">Things I've built</H2>
      <div className="grid grid-cols-1 gap-6 min-[720px]:grid-cols-2">
        {projects.map((p, i) => (
          <Reveal key={p.id} delay={(i % 2) * 0.08} className="flex">
            <motion.button type="button" aria-haspopup="dialog" whileHover={{ y: -6 }}
              onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`) }}
              onClick={(e) => { last.current = e.currentTarget; setOpen(p) }}
              className="spot group flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-surface p-0 text-left text-ink transition-[border-color,box-shadow] hover:border-accent hover:shadow-xl">
              <div aria-hidden="true" className={`relative grid aspect-video place-items-center overflow-hidden border-b border-line bg-gradient-to-br ${p.gradient}`}>
                <span className="relative z-10 font-serif text-[clamp(1.6rem,4vw,2.2rem)] font-bold text-white drop-shadow-lg transition-transform duration-500 group-hover:scale-110">{p.mark}</span>
                <span className="absolute -bottom-[35%] -inset-x-[10%] h-[70%] rounded-t-[50%] bg-white/15" />
              </div>
              <div className="flex flex-1 flex-col gap-2.5 p-5">
                <span className="font-mono text-[.78rem] uppercase tracking-wide text-muted">{p.role}</span>
                <h3 className="text-2xl">{p.title}</h3>
                <p className="m-0 text-muted">{p.outcome}</p>
                <ul aria-label="Tech stack" className="mt-auto flex list-none flex-wrap gap-1.5 p-0 pt-2">
                  {p.stack.map((s) => <li key={s} className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[.74rem] text-muted">{s}</li>)}
                </ul>
                <span className="text-sm font-semibold text-accent">Read case study <span className="inline-block transition-transform group-hover:translate-x-1">→</span></span>
              </div>
            </motion.button>
          </Reveal>
        ))}
      </div>
      <Dialog project={open} onClose={() => { setOpen(null); last.current?.focus() }} />
    </Section>
  )
}
