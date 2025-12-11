import React, { useState, useEffect, useRef, useCallback } from 'react';
import ThreeScene from './components/ThreeScene';
import Controls from './components/Controls';
import HUD from './components/HUD';
import AmbientSound from './components/AmbientSound';
import { AppState, ChatMessage, GeminiResponse, SpeechRecognition } from './types';
import { sendMessageToGemini, synthesizeSpeech } from './services/geminiService';

const App: React.FC = () => {
    const [appState, setAppState] = useState<AppState>(AppState.IDLE);
    const [currentResponse, setCurrentResponse] = useState<GeminiResponse | null>(null);
    const [history, setHistory] = useState<ChatMessage[]>([]);
    const [audioLevel, setAudioLevel] = useState(0);
    const [hasInteracted, setHasInteracted] = useState(false); // Track user interaction for AudioContext

    // Audio & Speech Refs
    const recognitionRef = useRef<SpeechRecognition | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

    // Initialize Audio Analysis (Visualizer)
    useEffect(() => {
        const initAudio = async () => {
            try {
                // Check if getUserMedia is supported
                if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                    console.warn("getUserMedia not supported");
                    return;
                }

                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 64;
                const source = ctx.createMediaStreamSource(stream);
                source.connect(analyser);
                
                audioContextRef.current = ctx;
                analyserRef.current = analyser;
                sourceRef.current = source;

                const updateLevel = () => {
                    if (!analyserRef.current) return;
                    const data = new Uint8Array(analyser.frequencyBinCount);
                    analyser.getByteFrequencyData(data);
                    // Simple average
                    const avg = data.reduce((a, b) => a + b) / data.length;
                    setAudioLevel(avg / 255); // Normalize 0-1
                    requestAnimationFrame(updateLevel);
                };
                updateLevel();
            } catch (err) {
                console.warn("Mic access denied or not available. Visualizer will be static.", err);
            }
        };

        // Attempt init on mount, but often needs interaction
        // We delay slightly to avoid race with SpeechRecognition init if browser is strict
        setTimeout(initAudio, 1000);

        return () => {
            if(audioContextRef.current && audioContextRef.current.state !== 'closed') {
                audioContextRef.current.close();
            }
        }
    }, []);

    // Core Logic for Handling Query - defined here to be captured by Ref
    const handleUserQuery = async (text: string) => {
        setHasInteracted(true); // Enable ambient audio
        setAppState(AppState.THINKING);
        
        // Update History
        setHistory(prev => [...prev, { role: 'user', text, timestamp: Date.now() }]);

        // Call Gemini
        const response = await sendMessageToGemini(text);
        setCurrentResponse(response);
        setAppState(AppState.SPEAKING);

        // Update History with AI Text
        setHistory(prev => [...prev, { role: 'model', text: response.answer, timestamp: Date.now() }]);

        // Handle Audio Output (TTS)
        const audioBuffer = await synthesizeSpeech(response.answer);
        
        if (audioBuffer) {
           // Play server-side generated audio (buffer) logic here
        } else {
           // Browser Fallback
           const u = new SpeechSynthesisUtterance(response.answer);
           u.rate = 1.1;
           u.pitch = 0.9;
           // Attempt to find a "system" sounding voice
           const voices = window.speechSynthesis.getVoices();
           const systemVoice = voices.find(v => v.name.includes('Google US English')) || voices[0];
           if (systemVoice) u.voice = systemVoice;
           
           u.onend = () => {
               // Wait a moment showing text then return to sphere
               setTimeout(() => {
                   setAppState(prev => prev === AppState.SPEAKING ? AppState.IDLE : prev);
               }, 2000);
           };
           window.speechSynthesis.speak(u);
        }
    };

    // Ref to hold the latest handler to avoid stale closures in SpeechRecognition callbacks
    const handleUserQueryRef = useRef(handleUserQuery);
    useEffect(() => {
        handleUserQueryRef.current = handleUserQuery;
    });

    // Initialize Web Speech API - ONCE
    useEffect(() => {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            const instance = new SpeechRecognition();
            instance.continuous = false;
            instance.interimResults = false;
            instance.lang = 'en-US';

            instance.onstart = () => {
                setAppState(AppState.LISTENING);
            };
            
            instance.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                // Call the ref
                handleUserQueryRef.current(transcript);
            };

            instance.onerror = (event: any) => {
                console.error("Speech Error", event.error);
                
                // Specific error handling
                if (event.error === 'not-allowed' || event.error === 'audio-capture') {
                     alert("Microphone access failed. Please ensure permissions are granted.");
                }

                // Reset state safely
                setAppState(prev => (prev === AppState.LISTENING ? AppState.IDLE : prev));
            };

            instance.onend = () => {
                // If we simply stopped listening without a result (silence), go back to IDLE
                setAppState(prev => (prev === AppState.LISTENING ? AppState.IDLE : prev));
            };

            recognitionRef.current = instance;
        }
    }, []); // Dependency array empty: Setup ONLY ONCE

    const startListening = useCallback(() => {
        setHasInteracted(true);
        if (recognitionRef.current) {
            try {
                // Abort any current instances to be safe before starting
                recognitionRef.current.abort(); 
                recognitionRef.current.start(); 
            } catch(e) {
                console.error("Failed to start recognition", e);
            }
        } else {
            alert("Speech Recognition not supported in this browser.");
        }
    }, []);

    const stopListening = useCallback(() => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }
    }, []);

    return (
        <div className="relative w-full h-screen bg-space text-white overflow-hidden">
            <AmbientSound appState={appState} enabled={hasInteracted} />
            
            <ThreeScene 
                appState={appState} 
                displayText={currentResponse?.displayText || ''}
                audioLevel={audioLevel}
                sentiment={currentResponse?.sentiment}
                hexColor={currentResponse?.hexColor}
            />
            
            <div className="absolute top-6 left-6 z-10 pointer-events-none">
                <h1 className="font-display text-2xl text-neon tracking-wider shadow-neon">ASTRAL J.A.R.V.I.S.</h1>
                <div className="flex items-center gap-2 mt-2">
                    <div className={`w-2 h-2 rounded-full ${appState === AppState.IDLE ? 'bg-green-500' : 'bg-neon animate-pulse'}`} />
                    <span className="text-xs text-cyan-700 font-mono">GEMINI-2.5-FLASH CONNECTED</span>
                </div>
            </div>

            <HUD history={history} />
            
            <Controls 
                appState={appState}
                onStartListening={startListening}
                onStopListening={stopListening}
                onTextSubmit={handleUserQuery}
            />
        </div>
    );
};

export default App;