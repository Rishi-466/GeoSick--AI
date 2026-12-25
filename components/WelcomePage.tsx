
import React, { useState, useEffect, useMemo } from 'react';
import type { WaterLogSettings, WaterLogEntry, HealthForecast as HealthForecastData, RiskFactor, ActivityLogItem } from '../types';
import { 
  ScanIcon, 
  StethoscopeIcon, 
  DocumentChartBarIcon, 
  SparklesIcon, 
  ChevronRightIcon, 
  SunIcon, 
  WindIcon, 
  HazardIcon, 
  GlassWaterIcon,
  GlobeAltIcon,
  ClockIcon
} from './icons';
import { getHealthForecast } from '../services/geoSickService';
import { useNavigate } from 'react-router-dom';
import { useI18n } from './I18n';

const WATER_LOG_SETTINGS_KEY = 'geosick_waterlog_settings';
const WATER_LOG_TODAY_KEY = 'geosick_waterlog_today';
const ACTIVITY_HISTORY_KEY = 'geosick_activity_history';

const DEFAULT_SETTINGS: WaterLogSettings = {
  goal: 2500,
  notifications: { enabled: false, startTime: '09:00', endTime: '21:00', frequency: 60, },
};

// Advanced Card UI with Image Support
const FeatureCard: React.FC<{ 
  title: string; 
  desc: string; 
  icon: React.ReactNode; 
  onClick: () => void; 
  imageUrl: string;
  colorClass: string;
}> = ({ title, desc, icon, onClick, imageUrl, colorClass }) => (
  <button
    onClick={onClick}
    className="group relative overflow-hidden rounded-3xl bg-white shadow-lg border border-slate-200 transition-all duration-500 hover:shadow-2xl hover:-translate-y-2 text-left w-full h-64"
  >
    <div className="absolute inset-0 z-0">
      <img src={imageUrl} alt="" className="w-full h-full object-cover opacity-20 group-hover:scale-110 transition-transform duration-700 saturate-50" />
      <div className={`absolute inset-0 bg-gradient-to-br ${colorClass} opacity-10 group-hover:opacity-20 transition-opacity`}></div>
    </div>
    
    <div className="relative z-10 p-6 flex flex-col h-full justify-between">
      <div className="flex justify-between items-start">
        <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100 text-slate-800">
          {icon}
        </div>
        <ChevronRightIcon className="w-6 h-6 text-slate-300 group-hover:text-slate-600 transition-colors" />
      </div>
      
      <div>
        <h3 className="text-xl font-black text-slate-900 mb-2 tracking-tight">{title}</h3>
        <p className="text-sm font-medium text-slate-600 leading-relaxed max-w-[200px]">
          {desc}
        </p>
      </div>
    </div>
  </button>
);

const RiskFactorIcon: React.FC<{ name: string }> = ({ name }) => {
    const lowerCaseName = name.toLowerCase();
    if (lowerCaseName.includes('air quality')) return <WindIcon className="w-5 h-5 text-slate-500" />;
    if (lowerCaseName.includes('uv index')) return <SunIcon className="w-5 h-5 text-orange-400" />;
    return <HazardIcon className="w-5 h-5 text-red-500" />;
};

export const WelcomePage: React.FC<{
  onAnalyze: () => void;
  onAnalyzePrescription: () => void;
  onAnalyzeMentalHealth: () => void;
  onCheckSymptoms: () => void;
  onWaterLog: () => void;
}> = ({ onAnalyze, onAnalyzePrescription, onAnalyzeMentalHealth, onCheckSymptoms, onWaterLog }) => {
    const navigate = useNavigate();
    const [forecast, setForecast] = useState<HealthForecastData | null>(null);
    const [forecastNote, setForecastNote] = useState('Checking live weather and air quality for your location...');
    const [askLocation, setAskLocation] = useState(false);
    const [waterLog, setWaterLog] = useState<WaterLogEntry[]>([]);
    const { t, language } = useI18n();

    const locate = () => {
        setAskLocation(false);
        setForecastNote('Checking live weather and air quality for your location...');
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                try {
                    setForecast(await getHealthForecast({ lat: pos.coords.latitude, lng: pos.coords.longitude }, language));
                } catch (e) {
                    setForecastNote(e instanceof Error ? e.message : 'Live conditions are not available right now.');
                }
            },
            () => setForecastNote('Allow location access to see live weather and air quality where you are.')
        );
    };

    // Load Data. Location is fetched straight away only if it was already allowed; otherwise the visitor asks for it
    // with a button, so the browser's permission prompt never appears unprompted on page load.
    useEffect(() => {
        let live = true;
        (navigator.permissions?.query({ name: 'geolocation' }) ?? Promise.reject())
            .then(p => p.state === 'granted')
            .catch(() => false)
            .then(granted => {
                if (!live) return;
                if (granted) locate();
                else { setAskLocation(true); setForecastNote('See live weather and air quality where you are.'); }
            });

        const storedWater = localStorage.getItem(WATER_LOG_TODAY_KEY);
        if (storedWater) {
            const today = new Date().toDateString();
            setWaterLog(JSON.parse(storedWater).filter((e: any) => new Date(e.timestamp).toDateString() === today));
        }
        return () => { live = false; };
    }, [language]);

    const totalIntake = useMemo(() => waterLog.reduce((sum, e) => sum + e.amount, 0), [waterLog]);
    const waterProgress = Math.min((totalIntake / 2500) * 100, 100);


    return (
        <div className="w-full min-h-screen bg-slate-50 p-6 lg:p-10 animate-fade-in">
            <div className="max-w-[1400px] mx-auto space-y-10">
                
                {/* Hero Header */}
                <section className="flex flex-col md:flex-row justify-between items-end gap-6">
                    <div className="space-y-2">
                        <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-[10px] font-black uppercase tracking-widest">
                            <SparklesIcon className="w-3.5 h-3.5" />
                            <span>Your Daily Overview</span>
                        </div>
                        <h1 className="text-4xl md:text-6xl font-black text-slate-900 tracking-tight leading-none">
                            {t('what_today')}
                        </h1>
                        <p className="text-lg text-slate-500 font-medium">Ready for your daily health briefing?</p>
                    </div>
                    
                    <div className="flex gap-4">
                        <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-200 flex items-center gap-4 px-6">
                            <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center">
                                <ClockIcon className="w-6 h-6 text-blue-600" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase">Current Session</p>
                                <p className="text-sm font-bold text-slate-800">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                            </div>
                        </div>
                    </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    
                    {/* Left Column: Intelligence Suite */}
                    <div className="lg:col-span-8 space-y-8">
                        
                        {/* Featured Briefing */}
                        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 text-slate-900 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-10 opacity-10 group-hover:rotate-12 transition-transform duration-1000">
                                <GlobeAltIcon className="w-64 h-64" />
                            </div>
                            
                            <div className="relative z-10 flex flex-col md:flex-row gap-8 items-center">
                                <div className="flex-1 space-y-6">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center border border-blue-100">
                                            <WindIcon className="w-6 h-6 text-blue-400" />
                                        </div>
                                        <h2 className="text-2xl font-bold tracking-tight">Environmental HealthCast</h2>
                                    </div>
                                    <p className="text-slate-600 font-medium leading-relaxed">
                                        {forecast?.summary || forecastNote}
                                    </p>
                                    {askLocation && !forecast && (
                                        <button onClick={locate} className="mr-3 border border-blue-600 text-blue-700 font-black py-3 px-8 rounded-2xl text-sm transition-all hover:bg-blue-50 active:scale-95">
                                            Use my location
                                        </button>
                                    )}
                                    <button 
                                        onClick={() => navigate('/briefing')}
                                        className="bg-blue-600 text-white font-black py-3 px-8 rounded-2xl text-sm transition-all hover:bg-blue-700 active:scale-95"
                                    >
                                        Explore Full Report
                                    </button>
                                </div>
                                
                                <div className="w-full md:w-64 space-y-3">
                                    {forecast?.riskFactors.slice(0, 3).map(risk => (
                                        <div key={risk.name} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center gap-4">
                                            <RiskFactorIcon name={risk.name} />
                                            <div className="min-w-0">
                                                <p className="text-xs font-black uppercase text-slate-600 truncate">{risk.name}</p>
                                                <p className="text-sm font-bold text-slate-900">{risk.level}</p>
                                            </div>
                                        </div>
                                    )) || Array(3).fill(0).map((_, i) => <div key={i} className="h-16 bg-slate-100 animate-pulse rounded-2xl"></div>)}
                                </div>
                            </div>
                        </div>

                        {/* Analysis Grid */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between px-2">
                                <h2 className="text-2xl font-black text-slate-800 tracking-tight">Health Check Tools</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <FeatureCard 
                                    title="Area Scan" 
                                    desc="Check a photo of your surroundings for visible health hazards." 
                                    icon={<ScanIcon className="w-6 h-6" />}
                                    imageUrl="/images/scan-card.webp"
                                    colorClass="from-blue-500 to-cyan-500"
                                    onClick={onAnalyze}
                                />
                                <FeatureCard 
                                    title="Symptom Check" 
                                    desc="Describe how you feel and get cautious guidance on next steps." 
                                    icon={<StethoscopeIcon className="w-6 h-6" />}
                                    imageUrl="/images/symptom-card.webp"
                                    colorClass="from-teal-500 to-emerald-500"
                                    onClick={onCheckSymptoms}
                                />
                                <FeatureCard 
                                    title="Script Reader" 
                                    desc="Read the medicine names on a prescription photo." 
                                    icon={<DocumentChartBarIcon className="w-6 h-6" />}
                                    imageUrl="/images/script-card.webp"
                                    colorClass="from-orange-500 to-rose-500"
                                    onClick={onAnalyzePrescription}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Personal Wellness & Stats */}
                    <div className="lg:col-span-4 space-y-8">
                        
                        {/* Hydration Widget */}
                        <div className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-lg group hover:shadow-xl transition-all duration-500">
                            <div className="flex justify-between items-start mb-8">
                                <div className="space-y-1">
                                    <h3 className="text-xl font-black text-slate-800">Hydration</h3>
                                    <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Daily Vital</p>
                                </div>
                                <button 
                                    onClick={onWaterLog}
                                    aria-label="Open the Water Log"
                                    className="p-3 bg-cyan-50 text-cyan-600 rounded-2xl hover:bg-cyan-600 hover:text-white transition-all active:scale-90"
                                >
                                    <GlassWaterIcon className="w-6 h-6" />
                                </button>
                            </div>
                            
                            <div className="flex flex-col items-center">
                                <div className="relative w-40 h-40 mb-6">
                                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                        <circle cx="50" cy="50" r="45" fill="none" stroke="rgb(var(--neutral-100))" strokeWidth="8" />
                                        <circle 
                                            cx="50" cy="50" r="45" fill="none" stroke="rgb(var(--accent-600))" 
                                            strokeWidth="8" strokeDasharray="283" 
                                            strokeDashoffset={283 - (283 * waterProgress) / 100}
                                            strokeLinecap="round"
                                            className="transition-all duration-1000 ease-out"
                                        />
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                                        <span className="text-3xl font-black text-slate-900">{Math.round(waterProgress)}%</span>
                                    </div>
                                </div>
                                <div className="text-center">
                                    <p className="text-2xl font-black text-slate-900">{totalIntake} <span className="text-sm text-slate-400 font-bold">ML</span></p>
                                    <p className="text-xs font-bold text-slate-500">Goal: 2500 ML</p>
                                </div>
                            </div>
                        </div>

                        {/* Mind Check Mini-Card */}
                        <button 
                            onClick={onAnalyzeMentalHealth}
                            className="w-full bg-gradient-to-br from-indigo-600 to-purple-700 rounded-[2rem] p-6 text-white text-left shadow-xl hover:scale-[1.02] transition-all relative overflow-hidden"
                        >
                            <div className="absolute -bottom-4 -right-4 opacity-20">
                                <SparklesIcon className="w-32 h-32" />
                            </div>
                            <h3 className="text-xl font-black mb-1">Mind Check</h3>
                            <p className="text-indigo-100 text-sm font-medium mb-4">Take a few minutes to reflect on how you are doing.</p>
                            <span className="text-[10px] font-black uppercase bg-white/20 px-3 py-1 rounded-full">New Assessment Available</span>
                        </button>

                        {/* Activity History Quick Look */}
                        <div className="bg-white rounded-[2.5rem] p-6 border border-slate-200 shadow-sm">
                            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-6 px-2">Analysis Activity</h3>
                            <ActivityHistoryMini />
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
};

const ActivityHistoryMini: React.FC = () => {
    const [history, setHistory] = useState<ActivityLogItem[]>([]);

    useEffect(() => {
        const stored = localStorage.getItem(ACTIVITY_HISTORY_KEY);
        if (stored) setHistory((JSON.parse(stored) as ActivityLogItem[]).slice(0, 3));
    }, []);

    if (history.length === 0) return <p className="text-xs text-slate-400 italic px-2">No recent checks yet.</p>;

    return (
        <div className="space-y-4">
            {history.map((item, idx) => (
                <div key={idx} className="flex items-center gap-4 p-3 hover:bg-slate-50 rounded-2xl transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500">
                        {item.type === 'image-analysis' ? <ScanIcon className="w-5 h-5" /> : <StethoscopeIcon className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-800 truncate">{item.title}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">{new Date(item.timestamp).toLocaleDateString()}</p>
                    </div>
                </div>
            ))}
        </div>
    );
};
