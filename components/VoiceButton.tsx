import React, { useRef, useState } from 'react';
import { MicrophoneIcon } from './icons';
import { startRecording, voiceSupported } from '../services/speech';

/** Microphone button: press to speak, press again to stop; the words are written into the text box. */
export const VoiceButton: React.FC<{ onText: (text: string) => void; onError: (message: string) => void; disabled?: boolean; className?: string }> =
  ({ onText, onError, disabled, className = '' }) => {
    const [state, setState] = useState<'idle' | 'recording' | 'working'>('idle');
    const stop = useRef<(() => Promise<string>) | null>(null);

    if (!voiceSupported()) {
      return (
        <button type="button" disabled className={`${className} text-slate-400 cursor-not-allowed`} aria-label="Voice typing is not available in this browser" title="Voice typing is not available in this browser">
          <MicrophoneIcon className="w-6 h-6" />
        </button>
      );
    }

    const toggle = async () => {
      if (state === 'recording' && stop.current) {
        setState('working');
        try {
          const text = await stop.current();
          if (text) onText(text); else onError("I didn't hear any words. Try again a little closer to the microphone.");
        } catch {
          onError('Voice typing could not start its speech model. Please type instead.');
        }
        stop.current = null;
        setState('idle');
        return;
      }
      if (state !== 'idle') return;
      try {
        stop.current = await startRecording();
        setState('recording');
      } catch {
        onError('GeoSick could not use the microphone. Allow microphone access for this site, or type instead.');
      }
    };

    const label = state === 'recording' ? 'Stop and write what I said' : state === 'working' ? 'Writing what you said…' : 'Speak instead of typing (on your device)';
    return (
      <button type="button" onClick={toggle} disabled={disabled || state === 'working'} aria-label={label} title={label}
        className={`${className} transition-colors ${state === 'recording' ? 'text-red-600 bg-red-100 animate-pulse' : state === 'working' ? 'text-slate-500 animate-pulse' : 'text-slate-600 hover:bg-slate-200'}`}>
        <MicrophoneIcon className="w-6 h-6" />
      </button>
    );
  };
