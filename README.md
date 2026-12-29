# Portfolio

Vite + React + TypeScript + Tailwind v4 + Framer Motion.

```bash
npm install react react-dom framer-motion
npm install -D vite @vitejs/plugin-react typescript tailwindcss @tailwindcss/vite @types/react @types/react-dom
npm run dev      # local dev
npm run build    # type-check + production build to dist/
```

- Content: `src/data.ts` (projects, jobs, skills, links).
- Contact form: copy `.env.example` to `.env.local` and set `VITE_FORM_ENDPOINT` (Formspree etc.). Empty = mailto fallback.
- `legacy/index.static.html` is the earlier single-file version.
