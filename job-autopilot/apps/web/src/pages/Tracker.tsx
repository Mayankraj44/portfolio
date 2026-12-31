import { STATUSES } from '@ja/core/types';
import { Link } from 'react-router-dom';
import { api, useAction, useLoad } from '../api';

export function Tracker() {
  const { data: jobs, reload } = useLoad<any[]>('/jobs');
  const { message, run } = useAction();
  const move = (id: number, status: string) => run(async () => {
    await api(`/jobs/${id}`, 'PATCH', { status });
    await reload();
    return `Moved to ${status}`;
  });
  return (
    <>
      <h1>Tracker</h1>
      <p role="status" className="text-sm">{message}</p>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {STATUSES.map((status) => {
          const column = (jobs ?? []).filter((j) => j.status === status);
          return (
            <section key={status} aria-label={status} className="w-56 shrink-0 rounded-lg bg-slate-100 p-2 dark:bg-slate-900"
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => move(Number(e.dataTransfer.getData('text')), status)}>
              <h2 className="text-sm">{status} ({column.length})</h2>
              <ul className="space-y-2">
                {column.map((j) => (
                  <li key={j.id} draggable onDragStart={(e) => e.dataTransfer.setData('text', String(j.id))} className="card cursor-grab p-2 text-sm">
                    <Link to={`/jobs/${j.id}`} className="font-medium">{j.title}</Link>
                    <div>{j.company} · {j.score}</div>
                    <select aria-label={`Move ${j.title} to`} value={j.status} onChange={(e) => move(j.id, e.target.value)}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
