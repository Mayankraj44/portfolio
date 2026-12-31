import { useLoad } from '../api';

interface Point { label: string; value: number }

/** single-series horizontal bars with direct values, so no legend is needed */
function Bars({ title, data }: { title: string; data: Point[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <section className="card">
      <h2>{title}</h2>
      {data.length === 0 && <p className="text-sm">No data yet.</p>}
      <table className="w-full text-sm">
        <caption className="sr-only">{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label} title={`${d.label}: ${d.value}`} className="hover:bg-slate-100 dark:hover:bg-slate-800">
              <th scope="row" className="w-28 py-0.5 pr-2 text-left font-normal">{d.label}</th>
              <td><div aria-hidden className="h-3 rounded-r bg-(--series)" style={{ width: `${(100 * d.value) / max}%` }} /></td>
              <td className="w-10 pl-2 text-right tabular-nums">{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Dashboard() {
  const { data: s, error } = useLoad('/stats');
  if (!s) return <p>{error || 'Loading...'}</p>;
  const tiles = [['New jobs today', s.newToday], ['Applications sent', s.applied], ['Response rate', `${s.responseRate}%`],
    ['Average match score', s.averageScore], ['Need manual action', s.needsManual], ['Follow-ups due', s.followUpsDue]];
  return (
    <>
      <h1>Dashboard</h1>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([k, v]) => <div key={k} className="card"><dt className="text-xs text-slate-500 dark:text-slate-400">{k}</dt><dd className="text-2xl font-semibold">{v}</dd></div>)}
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        <Bars title="Top sources" data={s.sources} />
        <Bars title="Pipeline" data={s.statuses} />
        <Bars title="Applications, last 14 days" data={s.perDay} />
      </div>
    </>
  );
}
