import React from 'react';
import { Link } from 'react-router-dom';

const ISSUES = 'https://github.com/nikshith-nooka/GeoSick--AI/issues';

const FAQS: [string, React.ReactNode][] = [
  ['Is GeoSick a replacement for a doctor?', 'No. GeoSick gives general information. It is not a medical device, does not diagnose and does not replace a doctor or pharmacist. In an emergency call 112.'],
  ['How does it work?', <>Photos and prescriptions are read on your device by small models; symptom and wellness guidance follows written, cautious rules; live data comes from Open-Meteo, OpenStreetMap and the WHO. Numbers and limits are on <Link className="font-semibold text-blue-700 underline underline-offset-4" to="/about">How GeoSick works</Link>.</>],
  ['Is my data private?', <>There are no accounts and no GeoSick server. What GeoSick keeps stays in this browser, and you can delete it on <Link className="font-semibold text-blue-700 underline underline-offset-4" to="/your-data">Your data</Link>. Details: <Link className="font-semibold text-blue-700 underline underline-offset-4" to="/privacy">Privacy</Link>.</>],
];

/** GeoSick has no message service: questions go to the project's public issue tracker. */
export const ContactPage: React.FC = () => (
  <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Contact</h1>
    <p className="mt-2 text-slate-600">
      GeoSick has no message service. For questions, bugs or ideas, open an issue on GitHub. Issues are public, so please
      don't include health details.
    </p>
    <a href={ISSUES} target="_blank" rel="noopener noreferrer"
      className="mt-5 inline-flex rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">Open an issue on GitHub</a>
    <h2 className="mt-10 text-xl font-semibold text-slate-900">Common questions</h2>
    <dl className="mt-4 space-y-4">
      {FAQS.map(([q, a]) => (
        <div key={q} className="rounded-lg border border-slate-200 bg-white p-5">
          <dt className="font-semibold text-slate-900">{q}</dt>
          <dd className="mt-1 text-slate-600">{a}</dd>
        </div>
      ))}
    </dl>
  </div>
);
