import React from 'react';
import { NavLink } from 'react-router-dom';
import { GlobeIcon, HomeIcon, HistoryIcon, CloseIcon, ClipboardListIcon, InfoIcon, LockClosedIcon, ShieldCheckIcon, MailIcon } from './icons';
import { useI18n } from './I18n';
import { LanguageSelector } from './LanguageSelector';
import { ThemeToggle } from './ThemeToggle';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const item = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 w-full px-3 py-2.5 text-sm font-medium rounded-md transition-colors ${
    isActive ? 'bg-slate-200 text-slate-900' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
  }`;

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { t } = useI18n();
  const links: [string, string, React.ReactNode][] = [
    ['/dashboard', t('dashboard'), <HomeIcon className="w-5 h-5" />],
    ['/history', t('activity_history'), <HistoryIcon className="w-5 h-5" />],
    ['/issues', 'Local Issue Log', <ClipboardListIcon className="w-5 h-5" />],
    ['/explore', 'Globe', <GlobeIcon className="w-5 h-5" />],
    ['/about', 'How GeoSick works', <InfoIcon className="w-5 h-5" />],
    ['/your-data', 'Your data', <LockClosedIcon className="w-5 h-5" />],
    ['/privacy', 'Privacy', <ShieldCheckIcon className="w-5 h-5" />],
    ['/contact', 'Contact', <MailIcon className="w-5 h-5" />],
  ];

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/60 z-30 md:hidden transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
        aria-hidden="true"
      ></div>
      <aside className={`
        fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col h-screen p-4
        transition-transform duration-300 ease-in-out
        md:relative md:translate-x-0 md:flex-shrink-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <NavLink to="/" className="flex items-center gap-2 px-2" onClick={onClose}>
            <GlobeIcon className="w-7 h-7 text-blue-600" />
            <span className="text-xl font-bold tracking-tight text-slate-900">GeoSick</span>
          </NavLink>
          <button onClick={onClose} className="md:hidden p-1 text-slate-600 hover:text-slate-900" aria-label="Close menu">
            <CloseIcon className="w-6 h-6" />
          </button>
        </div>

        <nav aria-label="Main" className="flex-grow mt-4 space-y-1 overflow-y-auto">
          {links.map(([to, label, icon]) => (
            <NavLink key={to} to={to} className={item} onClick={onClose}>{icon}<span>{label}</span></NavLink>
          ))}
        </nav>

        <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 px-2">
          <div>
            <label className="text-xs font-semibold text-slate-600">{t('language')}</label>
            <LanguageSelector variant="light" className="mt-1" />
          </div>
          <ThemeToggle />
          <p className="text-xs text-slate-600">No account needed. What GeoSick keeps stays in this browser.</p>
        </div>
      </aside>
    </>
  );
};
