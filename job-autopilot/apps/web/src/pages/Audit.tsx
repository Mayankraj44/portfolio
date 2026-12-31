import { useLoad } from '../api';

export function Audit() {
  const { data, error } = useLoad<any[]>('/audit');
  return (
    <>
      <h1>Audit log</h1>
      <p className="text-sm">Latest 200 fetches, submissions and settings changes. {error}</p>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr><th>When</th><th>Kind</th><th>Source</th><th>Where</th><th>What</th></tr></thead>
          <tbody>
            {data?.map((a) => (
              <tr key={a.id} className="border-t border-slate-200 align-top dark:border-slate-800">
                <td className="pr-3 whitespace-nowrap">{new Date(a.at).toLocaleString()}</td><td className="pr-3">{a.kind}</td><td className="pr-3">{a.source}</td>
                <td className="max-w-xs pr-3 break-all">{a.target}</td><td className="break-all">{JSON.stringify(a.detail)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
