import { ErrorText } from './ErrorText';
// Small pages: Privacy, Your data and Not found.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteAllData, downloadAllData } from '../services/accountData';
import { downloadFeedback, listFeedback } from '../services/feedback';
import { listIssues } from '../services/issues';
import { GlobeIcon } from './icons';

const page = 'mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12';
const card = 'rounded-lg border border-slate-200 bg-white p-5 sm:p-6';
const link = 'font-semibold text-blue-700 underline underline-offset-4';

/** What GeoSick keeps, where, and what leaves the device. Adapted from the hackathon version, without accounts. */
export const PrivacyPage: React.FC = () => (
  <div className={page}>
    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Privacy</h1>
    <p className="mt-2 text-slate-600">What GeoSick keeps, where it stays and what leaves your device. Updated December 2026.</p>
    <div className="mt-6 space-y-5 text-slate-600">
      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">No accounts</h2>
        <p className="mt-2">GeoSick has no sign-up and no server of its own. Nobody, including the developer, can see what you do in it.</p>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">Read on your device</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>Photos for Area Scan and the Prescription Reader are read in your browser and never uploaded.</li>
          <li>Symptoms, Mind Check answers and Assistant messages are checked in your browser.</li>
          <li>Voice typing uses your browser's own speech feature, which may send audio to the browser's maker. Typing avoids that.</li>
        </ul>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">Kept in this browser</h2>
        <p className="mt-2">
          History, the water log, the Local Issue Log, your language and "Was this right?" answers after an Area Scan (768 numbers
          per photo, never the photo) are stored unencrypted in this browser. Anyone who uses this browser profile can read them.
          You can delete all of it on <Link className={link} to="/your-data">Your data</Link>.
        </p>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">What leaves your device</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>Your rounded location goes to Open-Meteo (weather and air quality) and OpenStreetMap (place names, nearby hospitals) when you use the Globe, the briefing or nearby facilities.</li>
          <li>Outbreak news is fetched from the World Health Organization.</li>
          <li>Issues you log are not sent to any authority.</li>
        </ul>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold text-slate-900">Health notice</h2>
        <p className="mt-2">GeoSick gives general information. It is not a medical device, does not diagnose and does not replace a doctor or pharmacist. In an emergency call 112.</p>
      </section>
    </div>
  </div>
);

/** Everything GeoSick keeps in this browser, and one button to delete it. */
export const DataPage: React.FC = () => {
  const [answers, setAnswers] = useState<number | null>(null);
  const [state, setState] = useState<'idle' | 'deleted' | 'failed'>('idle');
  useEffect(() => { listFeedback().then(r => setAnswers(r.length), () => setAnswers(0)); }, [state]);
  const issues = listIssues().length;

  const remove = async () => {
    if (!confirm('Delete everything GeoSick keeps in this browser? This cannot be undone.')) return;
    try { await deleteAllData(); setState('deleted'); } catch { setState('failed'); }
  };

  return (
    <div className={page}>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Your data</h1>
      <p className="mt-2 text-slate-600">
        GeoSick has no accounts. What it keeps is stored only in this browser, and belongs to whoever uses it.
      </p>
      <section className={`${card} mt-6`}>
        <h2 className="text-lg font-semibold text-slate-900">Kept here</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">
          <li>History of your checks and scans</li>
          <li>Water log and its reminder settings</li>
          <li>Local Issue Log: <span className="font-mono">{issues}</span> {issues === 1 ? 'issue' : 'issues'}</li>
          <li>"Was this right?" answers after an Area Scan: <span className="font-mono">{answers ?? '…'}</span></li>
          <li>Your language</li>
        </ul>
        <button onClick={() => downloadAllData()} className="mt-4 mr-2 rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200">
          Download everything (JSON)
        </button>
        {!!answers && (
          <button onClick={() => downloadFeedback()} className="mt-4 rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200">
            Download my Area Scan answers (JSON)
          </button>
        )}
      </section>
      <section className={`${card} mt-5`}>
        <h2 className="text-lg font-semibold text-slate-900">Delete everything</h2>
        <p className="mt-2 text-slate-600">Removes all of the above from this browser. Nothing is stored anywhere else.</p>
        <button onClick={remove} className="mt-4 rounded-md border border-red-700 px-4 py-2 font-semibold text-red-700 hover:bg-red-50">
          Delete all GeoSick data in this browser
        </button>
        {state === 'deleted' && <p role="status" className="mt-3 font-medium text-slate-900">Deleted. GeoSick keeps nothing in this browser now.</p>}
        {state === 'failed' && <ErrorText className="mt-3 font-medium">Some data could not be deleted. Clear this site's data in your browser settings.</ErrorText>}
      </section>
    </div>
  );
};

/** Any address that isn't a screen. The Worker also answers these with a 404 status. */
export const NotFoundPage: React.FC = () => (
  <div className={`${page} text-center`}>
    <GlobeIcon className="mx-auto h-12 w-12 text-blue-600" />
    <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">There's nothing on this page</h1>
    <p className="mt-2 text-slate-600">The link may be old or mistyped.</p>
    <div className="mt-6 flex flex-wrap justify-center gap-3">
      <Link to="/dashboard" className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">Go to the dashboard</Link>
      <Link to="/about" className="rounded-md bg-slate-100 px-4 py-2 font-semibold text-slate-800 hover:bg-slate-200">How GeoSick works</Link>
    </div>
  </div>
);
