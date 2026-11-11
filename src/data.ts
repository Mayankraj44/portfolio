export const EMAIL = 'raj.mayank333@gmail.com'
export const RESUME_URL = 'https://drive.google.com/file/d/1JXr6mdu9FEs1PwYZipAKHiVo35nGOvmA/view'
export const SOCIALS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/mayank-raj-2027aa26a/' },
  { label: 'GitHub', href: 'https://github.com/Mayankraj44' },
]

export type Project = {
  id: string; gradient: string; mark: string; title: string; role: string
  outcome: string; stack: string[]; problem: string; approach: string; impact: string
  links: { label: string; href: string }[]
}

export const projects: Project[] = [
  {
    id: 'live', gradient: 'from-orange-700 to-amber-500', mark: 'Live Commerce',
    title: 'Live commerce at Flipkart', role: 'Software Developer · Flipkart',
    outcome: 'Cross-platform live-shopping, cart and browse experiences with feature parity between app and mSite.',
    stack: ['React Native', 'TypeScript', 'Redux', 'Lottie'],
    problem: 'Live shopping needed to feel real-time and native, while the mobile site lagged the app on search and browse features.',
    approach: 'Built animated live-stream comments with native React Native animation APIs, redesigned the Cart and Browse pages, and moved mSite search into a shared codebase with the app. Added auto-suggest and auto-select size driven by preferences and past orders.',
    impact: 'One shared implementation for app and web search, smoother live-stream UI, and fewer steps to add the right size to cart.',
    links: [],
  },
  {
    id: 'qa', gradient: 'from-slate-800 to-blue-600', mark: 'Test Dashboard',
    title: 'Automation test dashboard', role: 'Developer · Flipkart',
    outcome: 'Reporting dashboard that turns Maestro test runs into debuggable, filterable results.',
    stack: ['Maestro', 'Python', 'OpenCV', 'EasyOCR'],
    problem: 'Mobile UI test failures were hard to triage: no central view, no visual evidence, and re-running a failed case was manual.',
    approach: 'Wrote Maestro scripts for cross-device UI flows and built a dashboard with dynamic filters, error-screenshot viewing and manual relaunch of failed cases. Used OpenCV and EasyOCR for text detection and bounding-box extraction on screenshots.',
    impact: 'Faster failure diagnosis and a repeatable way to re-check flaky cases.',
    links: [],
  },
  {
    id: 'yumly', gradient: 'from-teal-700 to-emerald-500', mark: 'Yumly',
    title: 'Yumly', role: 'Solo build · Design + Frontend',
    outcome: 'Mobile-friendly food delivery app: browse, cart, checkout and order tracking.',
    stack: ['React', 'Vite', 'React Router', 'Tailwind'],
    problem: 'Food ordering flows are often cluttered on small screens, with too many taps between hunger and checkout.',
    approach: 'Built nearby-restaurant discovery, dish search, cuisine filters, cart and checkout, order tracking, favourites and guest profiles, all mobile-first.',
    impact: 'A complete ordering journey in a fast Vite app, deployed on Vercel.',
    links: [{ label: 'Live site', href: 'https://yumly-woad.vercel.app/' }],
  },
  {
    id: 'med', gradient: 'from-indigo-800 to-violet-600', mark: 'Med Cabinet',
    title: 'Med Cabinet', role: 'Solo build · Product + Frontend',
    outcome: 'Household medicine inventory with expiry alerts and a savings dashboard.',
    stack: ['React', 'TypeScript', 'Vite', 'Tailwind'],
    problem: 'Families lose money and safety margin to expired or duplicate medicines they forgot they owned.',
    approach: 'Built stock tracking, expiry alerts, usage monitoring and an impact dashboard showing waste reduced and potential savings. Data persists locally in the browser.',
    impact: 'Makes expiry visible before it becomes waste, with no sign-up needed.',
    links: [{ label: 'Live site', href: 'https://med-cabinet-topaz.vercel.app/' }],
  },
]

export const jobs = [
  { dates: 'Jun 2023 – Present', title: 'Software Developer', org: 'Flipkart (via Recro) · Bengaluru', points: [
    'Shipped cross-platform (React Native + web) live-commerce features: animated live-stream comments and redesigned Cart and Browse pages.',
    'Built auto-suggest and auto-select size using preferences and order history.',
    'Created an automation test dashboard with failure screenshots, filtering and relaunch, backed by OpenCV/EasyOCR.',
  ] },
  { dates: 'Apr 2021 – Jun 2023', title: 'Software Developer', org: 'Createbytes · Gurugram', points: [
    'Delivered client web apps on Next.js, GraphQL and Django, including a career consultation platform and a fitness chain site.',
    "Hardened APIs with JWT auth, adaptive rate limiting and Zod validation; built Khatabook's admin panel.",
  ] },
  { dates: 'Mar 2020 – Apr 2021', title: 'Freelance Software Developer', org: 'Winnebago', points: [
    'Built a smart-RV control app: lighting control plus live water-level and battery status.',
  ] },
]

export const skills = [
  ['Frontend', 'React, Next.js, React Native, TypeScript, Redux, React Query, SSR, PWA, Tailwind, SCSS, Material UI, Ant Design'],
  ['Backend & data', 'Node.js, Express, Django REST, GraphQL, Apollo, MongoDB, JWT auth, Zod validation'],
  ['Quality & tooling', 'Maestro UI tests, Webpack, Vite, OpenCV and EasyOCR for test tooling'],
  ['Languages', 'JavaScript, TypeScript, Python, C++, HTML, CSS'],
] as const
