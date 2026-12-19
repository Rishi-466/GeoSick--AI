import React, { useEffect, useState } from 'react';

type Choice = 'system' | 'light' | 'dark';
const KEY = 'geosick_theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

/** Light or dark follows the device unless you pick one; the choice is kept in this browser. */
export function applyTheme(choice: Choice = (localStorage.getItem(KEY) as Choice) || 'system') {
  const dark = choice === 'dark' || (choice === 'system' && media().matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111317' : '#f7f7f5');
}

export const ThemeToggle: React.FC = () => {
  const [choice, setChoice] = useState<Choice>(() => (localStorage.getItem(KEY) as Choice) || 'system');
  useEffect(() => {
    if (choice === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice);
    applyTheme(choice);
    if (choice !== 'system') return;
    const m = media(), on = () => applyTheme('system');
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [choice]);

  return (
    <div>
      <span id="theme-label" className="text-xs font-semibold text-slate-600">Theme</span>
      <div role="radiogroup" aria-labelledby="theme-label" className="mt-1 grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1">
        {(['system', 'light', 'dark'] as Choice[]).map(c => (
          <button key={c} role="radio" aria-checked={choice === c} onClick={() => setChoice(c)}
            className={`rounded px-2 py-1 text-xs font-semibold capitalize ${choice === c ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-700 hover:text-slate-900'}`}>
            {c === 'system' ? 'Auto' : c}
          </button>
        ))}
      </div>
    </div>
  );
};
