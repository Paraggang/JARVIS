import React, { useState, useEffect } from 'react';
import { AppState } from '../types';

interface ControlsProps {
  appState: AppState;
  onStartListening: () => void;
  onStopListening: () => void;
  onTextSubmit: (text: string) => void;
}

const Controls: React.FC<ControlsProps> = ({ appState, onStartListening, onStopListening, onTextSubmit }) => {
  const [inputText, setInputText] = useState('');
  const [showInput, setShowInput] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim()) {
      onTextSubmit(inputText);
      setInputText('');
      setShowInput(false);
    }
  };

  const isListening = appState === AppState.LISTENING;

  return (
    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 z-10 w-full max-w-md px-4">
      
      {/* Typed Input Fallback */}
      {showInput && (
        <form onSubmit={handleSubmit} className="w-full">
            <input 
                type="text" 
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask J.A.R.V.I.S..."
                className="w-full bg-slate-900/80 backdrop-blur border border-neon text-neon px-4 py-3 rounded-full outline-none placeholder-cyan-800/50 text-center font-sans"
                autoFocus
            />
        </form>
      )}

      <div className="flex gap-4">
        {/* Mic Button */}
        <button
          onClick={isListening ? onStopListening : onStartListening}
          className={`relative group w-16 h-16 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
            isListening 
              ? 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.5)]' 
              : 'border-neon shadow-[0_0_15px_rgba(0,229,255,0.3)] hover:scale-105'
          }`}
        >
          {isListening && (
            <span className="absolute inset-0 rounded-full bg-red-500/20 animate-ping" />
          )}
          
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`w-8 h-8 ${isListening ? 'text-red-500' : 'text-neon'}`}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
          </svg>
        </button>

        {/* Keyboard Toggle */}
        <button
           onClick={() => setShowInput(!showInput)}
           className="w-12 h-12 rounded-full border border-slate-600 bg-slate-900/50 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
        >
           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
             <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
           </svg>
        </button>
      </div>

      <div className="text-xs text-cyan-500/50 font-sans tracking-widest uppercase">
        {appState === AppState.IDLE && "System Online"}
        {appState === AppState.LISTENING && "Listening..."}
        {appState === AppState.THINKING && "Processing..."}
        {appState === AppState.SPEAKING && "Responding..."}
      </div>
    </div>
  );
};

export default Controls;
