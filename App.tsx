import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { HomePage } from './components/HomePage';
import { WelcomePage } from './components/WelcomePage';
import { AboutPage } from './components/AboutPage';
import { ContactPage } from './components/ContactPage';
import { ChatBot } from './components/ChatBot';
import { ImageAnalysisPage } from './components/ImageAnalysisPage';
import { CheckupPage } from './components/CheckupPage';
import { PrescriptionAnalysisPage } from './components/PrescriptionAnalysisPage';
import { IntroAnimation } from './components/IntroAnimation';
import { MentalHealthPage } from './components/MentalHealthPage';
import { SymptomCheckerPage } from './components/SymptomCheckerPage';
import { ActivityHistoryPage } from './components/ActivityHistoryPage';
import { HealthForecast } from './components/HealthForecast';
import { Sidebar } from './components/Sidebar';
import { WaterLogPage } from './components/WaterLogPage';
import { IssueLogPage } from './components/IssueLogPage';
import { DataPage, NotFoundPage, PrivacyPage } from './components/SitePages';
import { Bars3Icon, GlobeIcon } from './components/icons';
import { I18nProvider } from './components/I18n';
import { PATHS, titleOf } from './services/pages';
import type { ActivityLogItem } from './types';
import { LoadingSpinner } from './components/LoadingSpinner';
import { ErrorText } from './components/ErrorText';

// The globe brings three.js (about 1.7 MB); only the Globe screen needs it, so it loads when that screen opens.
const GlobePage = lazy(() => import('./components/GlobePage').then(m => ({ default: m.GlobePage })));

/** If the Globe's code can't be downloaded (usually: offline before it was ever opened), say so and offer a retry. */
class GlobeLoadError extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-xl p-8">
        <ErrorText title="The Globe needs internet">It couldn't be loaded. Check your connection and try again; the other screens still work offline.</ErrorText>
        <button onClick={() => location.reload()} className="mt-4 rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">Retry</button>
      </div>
    );
  }
}

const ACTIVITY_HISTORY_KEY = 'geosick_activity_history';

function loadHistory(): ActivityLogItem[] {
  try {
    const rows = JSON.parse(localStorage.getItem(ACTIVITY_HISTORY_KEY) || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** Says what still works when the device goes offline. */
function OfflineNote() {
  const [offline, setOffline] = useState(() => !navigator.onLine);
  useEffect(() => {
    const on = () => setOffline(false), off = () => setOffline(true);
    addEventListener('online', on); addEventListener('offline', off);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); };
  }, []);
  if (!offline) return null;
  return (
    <p role="status" className="border-b border-slate-200 bg-white px-4 py-2 text-sm text-slate-800">
      <strong>You're offline.</strong> Works offline once you have used it here: Area Scan, Symptom Checker, Prescription Reader, Mind Check, the assistant and your logs.
      Needs internet: the Globe, the Health Briefing, nearby facilities and new WHO alerts.
    </p>
  );
}

/** Every screen but the landing page: sidebar, mobile header and the assistant. */
function Shell({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="flex h-screen bg-slate-100">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden bg-white border-b border-slate-200 p-4 flex items-center justify-between shadow-sm relative z-20">
          <button onClick={() => setIsSidebarOpen(true)} className="text-slate-600 p-1" aria-label="Open menu">
            <Bars3Icon className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-2">
            <GlobeIcon className="w-7 h-7 text-blue-600" />
            <span className="text-lg font-bold tracking-tight text-slate-800">GeoSick</span>
          </div>
          <div className="w-7"></div>
        </header>
        <OfflineNote />
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
      <ChatBot onNavigate={page => navigate(PATHS[page])} />
    </div>
  );
}

function AppRoutes() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [history, setHistory] = useState<ActivityLogItem[]>(loadHistory);
  const [showIntro, setShowIntro] = useState(pathname === '/');

  useEffect(() => { document.title = titleOf(pathname); }, [pathname]);

  const go = (page: keyof typeof PATHS) => () => navigate(PATHS[page]);
  const addActivity = (item: Omit<ActivityLogItem, 'id' | 'timestamp'>) => {
    const entry: ActivityLogItem = { ...item, id: crypto.randomUUID(), timestamp: Date.now() };
    setHistory(prev => {
      const next = [entry, ...prev];
      try { localStorage.setItem(ACTIVITY_HISTORY_KEY, JSON.stringify(next)); } catch (e) { console.error('Could not save history:', e); }
      return next;
    });
  };
  const dash = go('welcome');

  if (showIntro) return <IntroAnimation onComplete={() => setShowIntro(false)} />;

  return (
    <Routes>
      <Route path="/" element={<HomePage onOpen={dash} onAboutClick={go('about')} onContactClick={go('contact')} onExploreClick={go('explore')} />} />
      <Route path="*" element={<Shell><Routes>
        <Route path={PATHS.welcome} element={<WelcomePage onAnalyze={go('image-analysis')} onAnalyzePrescription={go('prescription-analysis')}
          onAnalyzeMentalHealth={go('mental-health')} onCheckSymptoms={go('symptom-checker')} onWaterLog={go('water-log')} />} />
        <Route path={PATHS['image-analysis']} element={<ImageAnalysisPage onBack={dash} onScheduleCheckup={go('checkup')} onAnalysisComplete={addActivity} />} />
        <Route path={PATHS['prescription-analysis']} element={<PrescriptionAnalysisPage onBack={dash} onAnalysisComplete={addActivity} />} />
        <Route path={PATHS.checkup} element={<CheckupPage onBack={() => navigate(-1)} />} />
        <Route path={PATHS['mental-health']} element={<MentalHealthPage onBack={dash} onAnalysisComplete={addActivity} />} />
        <Route path={PATHS['symptom-checker']} element={<SymptomCheckerPage onBack={dash} onAnalysisComplete={addActivity} />} />
        <Route path={PATHS['health-briefing']} element={<HealthForecast onBack={dash} />} />
        <Route path={PATHS['activity-history']} element={<ActivityHistoryPage history={history} onBack={dash} />} />
        <Route path={PATHS['water-log']} element={<WaterLogPage onBack={dash} />} />
        <Route path={PATHS.issues} element={<IssueLogPage />} />
        <Route path={PATHS.explore} element={<GlobeLoadError><Suspense fallback={<LoadingSpinner />}><GlobePage onBack={dash} /></Suspense></GlobeLoadError>} />
        <Route path={PATHS.about} element={<AboutPage />} />
        <Route path={PATHS.privacy} element={<PrivacyPage />} />
        <Route path={PATHS.contact} element={<ContactPage />} />
        <Route path={PATHS.data} element={<DataPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes></Shell>} />
    </Routes>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </I18nProvider>
  );
}
