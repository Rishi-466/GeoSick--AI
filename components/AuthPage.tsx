import React, { useState } from 'react';
import { CloseIcon, HeartPulseIcon, ShieldCheckIcon } from './icons';
import type { User } from '../types';
import { hashPassword, verifyPassword, isHashed } from '../services/passwords';

interface AuthPageProps {
  onClose: () => void;
  onAuthSuccess: (user: User) => void;
}

const USERS_KEY = 'geosick_users';

export const AuthPage: React.FC<AuthPageProps> = ({ onClose, onAuthSuccess }) => {
  const [viewMode, setViewMode] = useState<'login' | 'signup'>('login');
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    confirm: '',
    identifier: '' 
  });
  
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
        await new Promise(res => setTimeout(res, 1200));
        const allUsers: any[] = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
        
        if (viewMode === 'login') {
            const id = formData.identifier.trim().toLowerCase();
            const foundUser = allUsers.find(u => 
              u.phone === id || (u.email && u.email.toLowerCase() === id)
            );
            
            if (foundUser && await verifyPassword(formData.password, foundUser.password)) {
                if (!isHashed(foundUser.password)) { // older account saved with a plain password: store a hash instead
                    foundUser.password = await hashPassword(formData.password);
                    localStorage.setItem(USERS_KEY, JSON.stringify(allUsers));
                }
                onAuthSuccess(foundUser);
            } else {
                throw new Error("That mobile number or email and password don't match an account on this device.");
            }
        } else {
            if (!formData.name || !formData.phone || !formData.email) {
              throw new Error('Please fill in your name, mobile number and email.');
            }
            if (formData.password.length < 6) {
              throw new Error('Please use a password of at least 6 characters.');
            }
            if (formData.password !== formData.confirm) {
              throw new Error("The two passwords don't match.");
            }
            if (allUsers.some(u => u.phone === formData.phone.trim() || (u.email && u.email === formData.email.trim().toLowerCase()))) {
              throw new Error('An account with this mobile number or email already exists on this device.');
            }
            
            const newUser: User = { 
                phone: formData.phone.trim(), 
                name: formData.name.trim(), 
                email: formData.email.trim().toLowerCase(), 
                password: await hashPassword(formData.password),
                // The first account created on this device manages it (Admin Dashboard). Accounts never leave the device.
                isAdmin: allUsers.length === 0,
                created_at: new Date().toISOString(),
                last_login_at: new Date().toISOString()
            };
            allUsers.push(newUser);
            localStorage.setItem(USERS_KEY, JSON.stringify(allUsers));
            onAuthSuccess(newUser);
        }
    } catch (err: any) {
        setError(err.message);
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex justify-center overflow-y-auto p-4 bg-slate-900/10 backdrop-blur-md animate-fade-in">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-[1000px] min-h-[640px] my-auto flex flex-col md:flex-row overflow-hidden animate-fade-in-up">
        
        {/* Left Branding Panel - Exact Screenshot 2 Match */}
        <div className="relative w-full md:w-[45%] h-64 md:h-auto overflow-hidden">
            {/* Background Medical Imagery */}
            <img 
                src="/images/auth-team.jpg" 
                alt="Medical Team" 
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-10000 hover:scale-110"
            />
            {/* Gradient Overlay for Legibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-slate-900/20"></div>
            
            {/* Logo Section */}
            <div className="absolute top-10 left-10 z-10 flex items-center gap-3">
                <div className="w-12 h-12 flex items-center justify-center bg-white/20 rounded-full backdrop-blur-md border border-white/30 shadow-lg">
                    <HeartPulseIcon className="w-6 h-6 text-white" />
                </div>
                <span className="text-3xl font-black text-white tracking-tighter">GeoSick</span>
            </div>

            {/* Bottom Panel Info */}
            <div className="absolute bottom-10 left-10 z-10 space-y-1">
                <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-[2px] bg-white/40"></div>
                    <span className="text-white/60 text-[10px] font-black uppercase tracking-[0.3em]">Private by design</span>
                </div>
                <h3 className="text-white text-xl font-bold tracking-tight">Your health, your device</h3>
                <p className="text-white/50 text-[11px] font-medium max-w-[220px] leading-relaxed">
                    Your account and your checks are stored only in this browser.
                </p>
            </div>
        </div>

        {/* Right Form Section */}
        <div className="flex-1 relative bg-white flex flex-col justify-center">
            {/* Close Button */}
            <button 
                onClick={onClose} 
                className="absolute top-8 right-8 p-2 text-slate-400 hover:text-slate-900 transition-all rounded-full hover:bg-slate-50"
                aria-label="Close"
            >
                <CloseIcon className="w-6 h-6" />
            </button>

            <div className="px-8 py-12 sm:px-16 lg:px-20 max-w-lg mx-auto w-full">
                {/* Shield Icon Decoration */}
                <div className="mb-8 flex">
                    <div className="w-12 h-12 bg-[#f1f5ff] rounded-2xl flex items-center justify-center border border-[#e5edff]">
                        <ShieldCheckIcon className="w-6 h-6 text-[#6366f1]" />
                    </div>
                </div>

                <header className="mb-10">
                    <h1 className="text-3xl font-black text-[#1e293b] tracking-tight leading-none mb-3">
                        {viewMode === 'login' ? "Welcome Back" : "Register Profile"}
                    </h1>
                    <p className="text-slate-500 text-sm font-medium leading-relaxed">
                        {viewMode === 'login' 
                            ? "Sign in to your GeoSick account on this device." 
                            : "Create an account to keep your checks and history on this device."}
                    </p>
                </header>

                <form onSubmit={handleAuth} className="space-y-6">
                    {viewMode === 'login' ? (
                        <div className="space-y-5 animate-fade-in">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Mobile Number or Email</label>
                                <input 
                                    aria-label="Mobile Number or Email" type="text" required 
                                    className="w-full px-5 py-4 bg-[#f8fafc] border border-slate-100 rounded-2xl text-slate-800 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-[#6366f1]/10 focus:bg-white transition-all font-medium" 
                                    placeholder="you@example.com" 
                                    value={formData.identifier} 
                                    onChange={e => setFormData({...formData, identifier: e.target.value})} 
                                    disabled={isLoading}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex justify-between items-center mb-0.5 px-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Password</label>
                                    <button type="button" onClick={() => setError("A forgotten password can't be reset: accounts exist only on this device. You can register again with another number or email.")} className="text-[10px] font-black text-[#6366f1] hover:underline uppercase tracking-wider">Reset?</button>
                                </div>
                                <input 
                                    aria-label="Password" type="password" required 
                                    className="w-full px-5 py-4 bg-[#f8fafc] border border-slate-100 rounded-2xl text-slate-800 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-[#6366f1]/10 focus:bg-white transition-all font-medium" 
                                    placeholder="••••••••" 
                                    value={formData.password} 
                                    onChange={e => setFormData({...formData, password: e.target.value})} 
                                    disabled={isLoading}
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4 animate-fade-in overflow-y-auto max-h-[300px] pr-2">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Full Name</label>
                                <input 
                                    aria-label="Full Name" type="text" required className="w-full px-5 py-3.5 bg-[#f8fafc] border border-slate-100 rounded-2xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6366f1]/10 transition-all" 
                                    placeholder="Dr. Sarah Jenkins" 
                                    value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} 
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Mobile</label>
                                    <input aria-label="Mobile" type="tel" required className="w-full px-5 py-3.5 bg-[#f8fafc] border border-slate-100 rounded-2xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6366f1]/10 transition-all" placeholder="+91..." value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Email</label>
                                    <input aria-label="Email" type="email" required className="w-full px-5 py-3.5 bg-[#f8fafc] border border-slate-100 rounded-2xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6366f1]/10 transition-all" placeholder="name@clinic.com" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Password</label>
                                    <input aria-label="Password" type="password" required className="w-full px-5 py-3.5 bg-[#f8fafc] border border-slate-100 rounded-2xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6366f1]/10 transition-all" placeholder="••••••••" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Confirm</label>
                                    <input aria-label="Confirm" type="password" required className="w-full px-5 py-3.5 bg-[#f8fafc] border border-slate-100 rounded-2xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6366f1]/10 transition-all" placeholder="••••••••" value={formData.confirm} onChange={e => setFormData({...formData, confirm: e.target.value})} />
                                </div>
                            </div>
                        </div>
                    )}

                    {error && (
                        <div role="alert" className="p-4 bg-rose-50 text-rose-600 text-[11px] font-bold rounded-xl border border-rose-100 animate-fade-in flex items-center gap-2">
                           <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span> {error}
                        </div>
                    )}

                    <button 
                        type="submit" 
                        disabled={isLoading}
                        className="w-full bg-[#5256e8] hover:bg-[#4347cf] text-white font-black py-5 px-4 rounded-2xl transition-all duration-300 shadow-xl shadow-[#5256e8]/20 active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none text-[13px] uppercase tracking-widest mt-2"
                    >
                        {isLoading ? (
                            <div className="w-5 h-5 border-[2.5px] border-white/30 border-t-white rounded-full animate-spin mx-auto"></div>
                        ) : (
                            <span>{viewMode === 'login' ? 'Authorize Access' : 'Create Profile'}</span>
                        )}
                    </button>
                </form>

                <footer className="mt-12 text-center pt-8 border-t border-slate-50">
                    <p className="text-[12px] font-bold text-slate-400">
                        {viewMode === 'login' ? "New to the network?" : "Already recognized?"}
                        <button 
                            onClick={() => { setViewMode(viewMode === 'login' ? 'signup' : 'login'); setError(''); }} 
                            className="ml-2 text-[#5256e8] font-black hover:text-[#4347cf] transition-colors"
                            disabled={isLoading}
                        >
                            {viewMode === 'login' ? 'Register Profile' : 'Sign in here'}
                        </button>
                    </p>
                </footer>
            </div>
        </div>
      </div>
    </div>
  );
};