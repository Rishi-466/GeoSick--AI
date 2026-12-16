import React from 'react';
import { HeartPulseIcon, LockClosedIcon, SparklesIcon, GlobeIcon } from './icons';
import { LanguageSelector } from './LanguageSelector';
import { useI18n } from './I18n';
import { VideoBackground } from './VideoBackground';

interface HomePageProps {
  onLoginClick: () => void;
  onAboutClick: () => void;
  onContactClick: () => void;
  onExploreClick: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onLoginClick, onAboutClick, onContactClick, onExploreClick }) => {
  const { t } = useI18n();

  return (
    <div className="relative w-full min-h-screen flex flex-col p-0 animate-fade-in overflow-hidden bg-white">
      <VideoBackground />

      <div className="relative z-10 w-full flex flex-col min-h-screen">
          {/* Exact Screenshot Header Match */}
          <header className="w-full">
              <div className="max-w-[1600px] mx-auto py-6 px-6 sm:px-12 flex justify-between items-center">
                  {/* Logo Section */}
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#3b82f6] rounded-xl shadow-sm">
                        <HeartPulseIcon className="w-6 h-6 text-white" />
                    </div>
                    <span className="text-2xl font-bold text-slate-900 tracking-tight flex items-baseline">
                        GeoSick <span className="ml-1.5 font-normal text-[#3b82f6]">Care</span>
                    </span>
                  </div>
                  
                  {/* Navigation Section */}
                  <div className="flex items-center space-x-6 sm:space-x-10">
                      <div className="hidden sm:block w-36">
                        <LanguageSelector variant="light" />
                      </div>
                      <nav className="hidden lg:flex items-center gap-10">
                          <button onClick={onAboutClick} className="text-[12px] font-bold text-slate-700 hover:text-blue-600 transition-colors uppercase tracking-[0.15em]">ABOUT</button>
                          <button onClick={onContactClick} className="text-[12px] font-bold text-slate-700 hover:text-blue-600 transition-colors uppercase tracking-[0.15em]">CONTACT</button>
                      </nav>
                      <button 
                        onClick={onLoginClick} 
                        className="bg-[#111827] hover:bg-slate-800 text-white font-bold py-2.5 px-9 rounded-full transition-all duration-300 text-sm shadow-md"
                      >
                          Login
                      </button>
                  </div>
              </div>
          </header>

          {/* Main Hero Section */}
          <main className="flex-grow flex flex-col justify-center px-6 sm:px-12 lg:px-24">
            <div className="w-full max-w-2xl animate-fade-in-up">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50/80 text-blue-700 rounded-full border border-blue-100 text-[10px] font-black uppercase tracking-[0.2em] mb-6 backdrop-blur-sm">
                    <SparklesIcon className="w-3.5 h-3.5" />
                    <span>Empowering Rural Healthcare</span>
                </div>

                <h1 className="text-6xl sm:text-7xl lg:text-[84px] font-black text-slate-900 tracking-tight leading-[0.95] mb-6">
                    Your private <br/>
                    <span className="text-[#3b82f6]">Symptom <br/>Checker.</span>
                </h1>
                
                <p className="text-lg sm:text-xl text-slate-600 font-semibold leading-relaxed mb-10 max-w-lg">
                    Simple, private health checks for you and your community: spot environmental risks, check symptoms and read prescriptions, right on your device.
                </p>
                
                <div className="flex flex-col sm:flex-row items-center gap-4">
                    <button
                        onClick={onExploreClick}
                        className="w-full sm:w-auto bg-white hover:bg-slate-50 text-slate-900 font-bold py-4 px-10 rounded-2xl flex items-center justify-center transition-all duration-300 transform hover:-translate-y-1 shadow-lg border border-slate-200 group text-base"
                    >
                        <GlobeIcon className="w-6 h-6 mr-3 text-blue-500 group-hover:rotate-12 transition-transform" />
                        Explore Globe
                    </button>
                    <button
                        onClick={onLoginClick}
                        className="w-full sm:w-auto bg-[#3b82f6] hover:bg-blue-500 text-white font-bold py-4 px-10 rounded-2xl flex items-center justify-center transition-all duration-300 transform hover:-translate-y-1 shadow-xl text-base"
                    >
                        <LockClosedIcon className="w-6 h-6 mr-3 text-blue-200" />
                        {t('get_started')}
                    </button>
                </div>
            </div>
          </main>
          
          {/* Footer Bar */}
          <footer className="w-full p-8 px-6 sm:px-12 flex justify-between items-center">
              <div className="flex items-center gap-4 text-slate-400 text-[9px] font-bold uppercase tracking-[0.4em]">
                  <span>Trusted Health Intelligence</span>
                  <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                  <span>Rural Clinic Support</span>
              </div>
              <span className="text-slate-300 text-[10px] font-bold">v3.0.0</span>
          </footer>
      </div>
    </div>
  );
};