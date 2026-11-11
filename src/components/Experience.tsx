import { jobs } from '../data'
import { motion } from 'framer-motion'
import { Eyebrow, H2, Section } from './ui'

export default function Experience() {
  return (
    <Section id="experience" labelledBy="exp-h">
      <Eyebrow>Experience</Eyebrow>
      <H2 id="exp-h">Where I've worked</H2>
      <ol className="m-0 ml-1.5 list-none border-l-2 border-line p-0">
        {jobs.map((j) => (
          <motion.li key={j.dates} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.5 }}
            className="relative grid gap-2 pb-8 pl-6 last:pb-0 min-[760px]:grid-cols-[180px_1fr] min-[760px]:gap-x-6">
              <span aria-hidden="true" className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-accent ring-4 ring-bg" />
              <time className="font-mono text-sm text-muted">{j.dates}</time>
              <div className="glass p-5 transition-colors hover:border-accent">
                <h3 className="font-sans text-xl font-semibold tracking-normal">{j.title}</h3>
                <p className="mb-2.5 mt-0.5 text-muted">{j.org}</p>
                <ul className="m-0 pl-4 text-muted">
                  {j.points.map((p) => <li key={p} className="py-0.5">{p}</li>)}
                </ul>
              </div>
          </motion.li>
        ))}
      </ol>
    </Section>
  )
}
