import { RESUME_URL } from '../data'
import { Eyebrow, H2, Section, btnPrimary } from './ui'

export default function Resume() {
  return (
    <Section id="resume" labelledBy="res-h">
      <div className="glass flex flex-wrap items-end justify-between gap-6 p-[clamp(1.5rem,5vw,3rem)]">
      <div className="[&>h2]:mb-0">
      <Eyebrow>Resume</Eyebrow>
      <H2 id="res-h">My experience, in detail.</H2>
      </div>
      <a className={btnPrimary} href={RESUME_URL} target="_blank" rel="noopener noreferrer">
        View resume (PDF)<span className="sr-only"> opens in a new tab</span>
      </a>
      </div>
    </Section>
  )
}
