import { ErrorText } from './ErrorText';
import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { addIssue, advanceIssue, deleteIssue, listIssues, type Issue, type Priority } from '../services/issues';
import { CloseIcon, DocumentChartBarIcon, MapPinIcon, PlusIcon } from './icons';

const PRIORITIES: Priority[] = ['High', 'Medium', 'Low'];
const field = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30';

/** Your own notes about local hazards, kept in this browser. Print one to report it yourself. */
export const IssueLogPage: React.FC = () => {
  const location = useLocation();
  const fromScan = (location.state as { hazard?: string } | null)?.hazard ?? '';
  const [issues, setIssues] = useState<Issue[]>(listIssues);
  const [what, setWhat] = useState(fromScan);
  const [where, setWhere] = useState('');
  const [details, setDetails] = useState('');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [error, setError] = useState('');
  const [printing, setPrinting] = useState<string | null>(null);

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done);
    window.print();
    return () => window.removeEventListener('afterprint', done);
  }, [printing]);

  const refresh = () => setIssues(listIssues());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      addIssue({ what, where, details, priority });
      setWhat(''); setWhere(''); setDetails(''); setPriority('Medium'); setError('');
      refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="print:hidden">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Local Issue Log</h1>
        <p className="mt-2 text-slate-600">
          Your own notes about hazards near you, such as standing water or an open drain. They stay in this browser:
          GeoSick does not send them to the city or anyone else. Print an issue to report it yourself.
        </p>

        <form onSubmit={submit} noValidate className="mt-6 grid gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-800 sm:col-span-2">What is the issue?
            <input className={field} value={what} onChange={e => setWhat(e.target.value)} />
          </label>
          <label className="text-sm font-semibold text-slate-800">Where is it?
            <input className={field} value={where} onChange={e => setWhere(e.target.value)} placeholder="Street, landmark or area" />
          </label>
          <label className="text-sm font-semibold text-slate-800">Priority
            <select className={field} value={priority} onChange={e => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map(p => <option key={p}>{p}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-800 sm:col-span-2">Details (optional)
            <textarea className={field} rows={3} value={details} onChange={e => setDetails(e.target.value)} />
          </label>
          {error && <ErrorText className="text-sm font-medium sm:col-span-2">{error}</ErrorText>}
          <div className="sm:col-span-2">
            <button type="submit" className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
              <PlusIcon className="h-5 w-5" />Save issue
            </button>
          </div>
        </form>

        <h2 className="mt-10 text-xl font-semibold text-slate-900">Saved in this browser ({issues.length})</h2>
        {issues.length === 0 && <p className="mt-2 text-slate-600">No issues yet. An Area Scan that finds a hazard can start one for you.</p>}
      </div>

      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {issues.map(issue => (
          <li key={issue.id} className={`rounded-lg border border-slate-200 bg-white p-4 ${printing && printing !== issue.id ? 'print:hidden' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-semibold text-slate-900">{issue.what}</h3>
              <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{issue.status}</span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-700"><MapPinIcon className="h-4 w-4 shrink-0" />{issue.where}</p>
            {issue.details && <p className="mt-2 text-sm text-slate-600">{issue.details}</p>}
            <p className="mt-2 text-xs text-slate-600">
              Priority: {issue.priority} · Logged {new Date(issue.createdAt).toLocaleString()} · <span className="font-mono">#{issue.id}</span>
            </p>
            <p className="mt-2 hidden text-xs print:block">Logged with GeoSick. This note was not sent to any authority.</p>
            <div className="mt-3 flex flex-wrap gap-2 print:hidden">
              {issue.status !== 'Resolved' && (
                <button onClick={() => { advanceIssue(issue.id); refresh(); }} className="rounded-md bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-200">
                  {issue.status === 'Open' ? 'Mark in progress' : 'Mark resolved'}
                </button>
              )}
              <button onClick={() => setPrinting(issue.id)} className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-200">
                <DocumentChartBarIcon className="h-4 w-4" />Print or save as PDF
              </button>
              <button onClick={() => { if (confirm('Delete this issue?')) { deleteIssue(issue.id); refresh(); } }} aria-label={`Delete issue ${issue.what}`}
                className="ml-auto rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700">
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
