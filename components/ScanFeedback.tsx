import React, { useState } from 'react';
import { addFeedback, downloadFeedback } from '../services/feedback';
import { LABELS, LABEL_NAMES, type Label } from '../services/hazardScan';
import { lastScan } from '../services/geoSickService';

// "Was this right?" under an Area Scan. Answers stay on this device; see services/feedback.ts.
export const ScanFeedback: React.FC = () => {
  const scan = lastScan;
  const [correcting, setCorrecting] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!scan) return null;

  const save = async (label: Label) => {
    await addFeedback({ predicted: scan.top, label, confidence: scan.confidence, features: scan.features, version: scan.version });
    setSaved(true);
  };

  const button = 'px-3 py-1.5 rounded-lg text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors';
  return (
    <div className="mt-6 pt-4 border-t border-slate-200/80 text-sm text-slate-600">
      {saved ? (
        <p>
          Thank you. Your answer is saved on this device only.{' '}
          <button onClick={() => void downloadFeedback()} className="text-blue-600 hover:underline font-semibold">Download my answers</button>
        </p>
      ) : correcting ? (
        <label className="flex flex-wrap items-center gap-2">
          What does the photo show?
          <select defaultValue="" onChange={e => void save(e.target.value as Label)} className="border border-slate-300 rounded-lg px-2 py-1.5 bg-white text-slate-700">
            <option value="" disabled>Choose one</option>
            {LABELS.map(l => <option key={l} value={l}>{LABEL_NAMES[l]}</option>)}
          </select>
        </label>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span>Was this right?</span>
          <button className={button} onClick={() => void save(scan.top as Label)}>Yes</button>
          <button className={button} onClick={() => setCorrecting(true)}>No</button>
        </div>
      )}
    </div>
  );
};
