export function Field({ label, value, onChange, type = 'text' }: { label: string; value: string | number; onChange: (v: string) => void; type?: string }) {
  return <label>{label}<input type={type} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}

/** one item per line, so values may contain commas */
export function ListField({ label, value, onChange, rows = 3 }: { label: string; value: string[]; onChange: (v: string[]) => void; rows?: number }) {
  return <label>{label} (one per line)<textarea rows={rows} value={value.join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} /></label>;
}

export const clean = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);
