/** canonical skill -> aliases (lowercase) */
const SKILLS: Record<string, string[]> = {
  React: ['react', 'react.js', 'reactjs'], 'React Native': ['react native', 'react-native'],
  TypeScript: ['typescript'], JavaScript: ['javascript', 'es6', 'ecmascript'], 'Node.js': ['node.js', 'nodejs', 'node js'],
  'Next.js': ['next.js', 'nextjs'], Redux: ['redux', 'redux toolkit'], GraphQL: ['graphql'], REST: ['rest api', 'rest apis', 'restful'],
  HTML: ['html', 'html5'], CSS: ['css', 'css3', 'sass', 'scss'], Tailwind: ['tailwind', 'tailwindcss'],
  Webpack: ['webpack'], Vite: ['vite'], Jest: ['jest'], Cypress: ['cypress'], Playwright: ['playwright'],
  'CI/CD': ['ci/cd', 'continuous integration', 'github actions', 'jenkins'], Docker: ['docker'], Kubernetes: ['kubernetes', 'k8s'],
  AWS: ['aws', 'amazon web services'], GCP: ['gcp', 'google cloud'], Azure: ['azure'],
  PostgreSQL: ['postgresql', 'postgres'], MySQL: ['mysql'], MongoDB: ['mongodb', 'mongo'], Redis: ['redis'], Kafka: ['kafka'],
  Python: ['python'], Java: ['java'], Kotlin: ['kotlin'], Swift: ['swift'], Golang: ['golang'], Ruby: ['ruby', 'ruby on rails'],
  Rust: ['rust'], 'C++': ['c++'], 'C#': ['c#', '.net'], PHP: ['php'], Angular: ['angular'], Vue: ['vue', 'vue.js', 'vuejs'], Svelte: ['svelte'],
  iOS: ['ios'], Android: ['android'], Expo: ['expo'], Microfrontends: ['microfrontends', 'micro-frontends', 'module federation'],
  Accessibility: ['accessibility', 'a11y', 'wcag'], Performance: ['web performance', 'performance optimization', 'core web vitals'],
  'System Design': ['system design'], Express: ['express.js', 'expressjs'], Fastify: ['fastify'], Storybook: ['storybook'],
};

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERNS = Object.entries(SKILLS).map(([name, aliases]) => ({
  name,
  re: new RegExp(`(?<![\\w+#])(?:${aliases.map(esc).join('|')})(?![\\w+#])`, 'i'),
}));

export function extractSkills(text: string): string[] {
  // "react native" must not also count as "react"
  const withoutRN = text.replace(/react[\s-]native/gi, ' ');
  return PATTERNS.filter((p) => p.re.test(p.name === 'React' ? withoutRN : text)).map((p) => p.name);
}

export function canonicalSkill(s: string): string {
  return extractSkills(s)[0] ?? s.trim();
}

export function stripHtml(html: string): string {
  const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => {
    if (e[0] !== '#') return entities[e.toLowerCase()] ?? m;
    const code = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });
  // decode first: some APIs (Greenhouse) return entity-escaped HTML
  return decode(decode(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|li|div|h\d)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim();
