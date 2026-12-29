import { skills } from '../data'
import { Eyebrow, H2, Reveal, Section } from './ui'

export default function About() {
  return (
    <Section id="about" labelledBy="about-h">
      <Reveal className="grid gap-10 min-[800px]:grid-cols-[1fr_1.1fr]">
        <div>
          <Eyebrow>About</Eyebrow>
          <H2 id="about-h">Product-minded, detail-obsessed.</H2>
          <p className="mb-4 max-w-[60ch] text-muted">B.Tech in Electronics and Computer Engineering from M.B.M. College of Engineering, Jodhpur. I started freelancing on connected-device apps, moved through an agency building full-stack products for many clients, and now work on large-scale mobile and web commerce at Flipkart.</p>
          <p className="max-w-[60ch] text-muted">I like owning features end to end: the animation that makes a live stream feel alive, the API that backs it, and the automated test that keeps it working.</p>
        </div>
        <dl className="m-0 grid gap-5">
          {skills.map(([t, d]) => (
            <div key={t} className="glass p-4">
              <dt className="mb-1 font-mono text-[.8rem] font-semibold uppercase tracking-[.06em]">{t}</dt>
              <dd className="m-0 flex flex-wrap gap-1.5 pt-1.5">
                {d.split(', ').map((s) => <span key={s} className="rounded-full border border-line bg-bg px-2.5 py-0.5 text-[.82rem] text-muted">{s}</span>)}
              </dd>
            </div>
          ))}
        </dl>
      </Reveal>
    </Section>
  )
}
