import { useState, type FormEvent, type ReactNode } from 'react'
import { EMAIL, SOCIALS } from '../data'
import { Eyebrow, H2, Section, btn, btnPrimary } from './ui'

type Errors = Partial<Record<'name' | 'email' | 'message', string>>
const ENDPOINT = import.meta.env.VITE_FORM_ENDPOINT as string | undefined
const field = 'w-full rounded-[10px] border-[1.5px] bg-surface px-3.5 py-3 text-ink'

function Field({ id, label, children, error }: { id: string; label: string; children: ReactNode; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      {children}
      <p id={`${id}-e`} className="mt-1 min-h-[1.2em] text-[.85rem] text-[var(--err)]">{error}</p>
    </div>
  )
}

export default function Contact() {
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState('')
  const [copied, setCopied] = useState('')

  const copy = async () => {
    try { await navigator.clipboard.writeText(EMAIL); setCopied('Copied!') }
    catch { setCopied('Select the address and press Ctrl/Cmd+C') }
    setTimeout(() => setCopied(''), 2500)
  }

  const validate = (d: FormData): Errors => {
    const name = String(d.get('name')).trim(), email = String(d.get('email')).trim(), message = String(d.get('message')).trim()
    const e: Errors = {}
    if (!name) e.name = 'Please enter your name.'
    if (!email) e.email = 'Please enter your email.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter a valid email address.'
    if (!message) e.message = 'Please write a message.'
    else if (message.length < 20) e.message = 'Message should be at least 20 characters.'
    return e
  }

  const onSubmit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const form = ev.currentTarget
    const data = new FormData(form)
    setStatus('')
    if (data.get('company')) return // honeypot
    const e = validate(data)
    setErrors(e)
    const first = (['name', 'email', 'message'] as const).find((k) => e[k])
    if (first) { (form.elements.namedItem(first) as HTMLElement | null)?.focus(); return }

    const payload = { name: String(data.get('name')).trim(), email: String(data.get('email')).trim(), message: String(data.get('message')).trim() }
    setSending(true)
    if (ENDPOINT) {
      try {
        const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) })
        if (!r.ok) throw new Error()
        form.reset(); setStatus('Thanks! Your message is on its way.')
      } catch { setStatus('Something went wrong. Please email me directly.') }
    } else {
      const body = `${payload.message}\n\n— ${payload.name} (${payload.email})`
      window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Portfolio enquiry from ' + payload.name)}&body=${encodeURIComponent(body)}`
      form.reset(); setStatus(`Opening your email app. If nothing happens, write to ${EMAIL}.`)
    }
    setSending(false)
  }

  const cls = (k: keyof Errors) => `${field} ${errors[k] ? 'border-[var(--err)]' : 'border-line'}`

  return (
    <Section id="contact" labelledBy="contact-h">
      <div className="glass grid gap-10 p-[clamp(1.25rem,5vw,3rem)] min-[800px]:grid-cols-2">
        <div>
          <Eyebrow>Contact</Eyebrow>
          <H2 id="contact-h">Let's talk.</H2>
          <p className="max-w-[44ch] text-muted">Hiring for a senior frontend or full-stack role, or have something to build? I usually reply within two days.</p>
          <div className="my-4 mb-6 flex flex-wrap items-center gap-3">
            <code className="break-all font-mono text-[1.05rem]">{EMAIL}</code>
            <button type="button" className={btn} onClick={copy}>Copy email</button>
            <span role="status" aria-live="polite" className="text-sm text-muted">{copied}</span>
          </div>
          <ul className="m-0 flex list-none flex-wrap gap-5 p-0">
            {SOCIALS.map((s) => <li key={s.href}><a className="font-semibold underline underline-offset-4" href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}
          </ul>
        </div>
        <form noValidate onSubmit={onSubmit} className="grid gap-2">
          <div aria-hidden="true" className="absolute -left-[9999px]"><label>Leave blank<input name="company" tabIndex={-1} autoComplete="off" /></label></div>
          <Field id="name" label="Name" error={errors.name}>
            <input id="name" name="name" autoComplete="name" required aria-invalid={!!errors.name} aria-describedby="name-e" className={cls('name')} />
          </Field>
          <Field id="email" label="Email" error={errors.email}>
            <input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!errors.email} aria-describedby="email-e" className={cls('email')} />
          </Field>
          <Field id="message" label="Message" error={errors.message}>
            <textarea id="message" name="message" required aria-invalid={!!errors.message} aria-describedby="message-e" className={`${cls('message')} min-h-32 resize-y`} />
          </Field>
          <button type="submit" disabled={sending} className={btnPrimary}>{sending ? 'Sending…' : 'Send message'}</button>
          <p role="status" aria-live="polite" className="m-0 min-h-6 font-semibold">{status}</p>
        </form>
      </div>
    </Section>
  )
}
