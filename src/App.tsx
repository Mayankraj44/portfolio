import { MotionConfig, motion, useScroll } from 'framer-motion'
import Header from './components/Header'
import Hero from './components/Hero'
import Projects from './components/Projects'
import About from './components/About'
import Experience from './components/Experience'
import Resume from './components/Resume'
import Contact from './components/Contact'

export default function App() {
  const { scrollYProgress } = useScroll()
  return (
    <MotionConfig reducedMotion="user">
      <a href="#main" className="fixed -top-16 left-4 z-[100] rounded-md bg-ink px-4 py-2 text-bg focus:top-4">Skip to content</a>
      <div aria-hidden="true" className="bg-fx" />
      <motion.div aria-hidden="true" style={{ scaleX: scrollYProgress }} className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-accent" />
      <Header />
      <main id="main">
        <Hero />
        <Projects />
        <About />
        <Experience />
        <Resume />
        <Contact />
      </main>
      <footer className="border-t border-line py-8 text-sm text-muted">
        <div className="mx-auto flex w-[min(100%-2.5rem,1080px)] flex-wrap justify-between gap-3">
          <span>© {new Date().getFullYear()} Mayank Raj. Built with React, Tailwind and Framer Motion.</span>
          <a href="#top" className="font-semibold hover:text-accent">Back to top ↑</a>
        </div>
      </footer>
    </MotionConfig>
  )
}
