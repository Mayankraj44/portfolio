import { motion } from 'framer-motion'
import { Section, btn, btnPrimary } from './ui'
import { RESUME_URL } from '../data'

const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.6 } } }

export default function Hero() {
  return (
    <Section id="top" className="pt-[clamp(3rem,10vw,7rem)]!">
      <div className="grid items-center gap-12 min-[900px]:grid-cols-[1.35fr_1fr]">
      <motion.div initial="hidden" animate="show" transition={{ staggerChildren: 0.12 }}>
        <motion.p variants={item} className="glass mb-6 inline-flex items-center gap-2.5 rounded-full! px-4 py-1.5 font-mono text-[.75rem] uppercase tracking-[.06em] text-muted">
          <span aria-hidden="true" className="size-2 flex-none animate-pulse rounded-full bg-emerald-500" />
          Software Development Engineer · Bengaluru, India
        </motion.p>
        <motion.h1 variants={item} className="max-w-[15ch] text-[clamp(2.4rem,7vw,4.5rem)]">
          Interfaces that feel <em className="gradient-text italic">instant</em>, on every screen.
        </motion.h1>
        <motion.p variants={item} className="my-6 max-w-[58ch] text-[clamp(1.05rem,2.2vw,1.2rem)] text-muted">
          I build cross-platform commerce experiences with React, React Native and TypeScript. Five years shipping product, from client sites to live shopping at Flipkart. I care about performance, polish and tests that catch regressions before users do.
        </motion.p>
        <motion.div variants={item} className="flex flex-wrap gap-3">
          <a className={btnPrimary} href="#work">View work →</a>
          <a className={btn} href={RESUME_URL} target="_blank" rel="noopener noreferrer">Resume ↗</a>
          <a className={btn} href="#contact">Contact</a>
        </motion.div>
        <motion.ul variants={item} className="mt-10 flex list-none flex-wrap gap-2 p-0 font-mono text-[.82rem] text-muted">
          <li className="glass rounded-full! px-3 py-1">Flipkart · 2023–now</li>
          <li className="glass rounded-full! px-3 py-1">React / React Native / Next.js</li>
          <li className="glass rounded-full! px-3 py-1">Open to senior roles</li>
        </motion.ul>
      </motion.div>
      <motion.div aria-hidden="true" initial={{ opacity: 0, y: 30, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: 2 }} transition={{ duration: 0.8, delay: 0.3 }}
        className="glass hidden overflow-hidden shadow-2xl min-[900px]:block">
        <div className="flex gap-1.5 border-b border-line px-4 py-3">
          {['bg-red-400', 'bg-amber-400', 'bg-emerald-400'].map((c) => <span key={c} className={`size-2.5 rounded-full ${c}`} />)}
        </div>
        <pre className="m-0 p-5 font-mono text-[.8rem] leading-7 text-muted">
          <span className="text-accent">const</span>{' developer = {\n'}
          {"  name: 'Mayank Raj',\n"}
          {"  now: 'Recro',\n"}
          {"  stack: ['React',\n          'React Native',\n          'TypeScript'],\n"}
          {"  cares: ['performance',\n          'user experience'],\n"}
          {'}'}
        </pre>
      </motion.div>
      </div>
    </Section>
  )
}
