import React, { useEffect, useRef } from 'react';
import { AppState } from '../types';

interface AmbientSoundProps {
    appState: AppState;
    enabled: boolean;
}

const AmbientSound: React.FC<AmbientSoundProps> = ({ appState, enabled }) => {
    const audioCtxRef = useRef<AudioContext | null>(null);
    const masterGainRef = useRef<GainNode | null>(null);
    const nodesRef = useRef<AudioNode[]>([]);

    useEffect(() => {
        if (!enabled || audioCtxRef.current) return;

        try {
            // Initialize Audio Context
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            audioCtxRef.current = ctx;

            const masterGain = ctx.createGain();
            masterGain.gain.value = 0; // Start silent, fade in later
            masterGain.connect(ctx.destination);
            masterGainRef.current = masterGain;

            // --- LAYER 1: Deep Drone (Detuned Oscillators) ---
            // Frequencies around 55Hz (A1) for deep rumble
            const oscConfigs = [
                { freq: 55, type: 'sawtooth' as OscillatorType, gain: 0.08 },
                { freq: 55.5, type: 'sawtooth' as OscillatorType, gain: 0.08 }, // Detuned slightly
                { freq: 110, type: 'sine' as OscillatorType, gain: 0.03 },     // Harmonic
            ];

            oscConfigs.forEach(conf => {
                const osc = ctx.createOscillator();
                osc.type = conf.type;
                osc.frequency.value = conf.freq;

                // Lowpass filter to muffle the harsh sawtooth
                const filter = ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.value = 180;
                filter.Q.value = 0.5;

                // LFO to slowly modulate filter cutoff (Subtle breathing effect)
                const lfo = ctx.createOscillator();
                lfo.frequency.value = 0.05 + Math.random() * 0.05; // Very slow
                const lfoGain = ctx.createGain();
                lfoGain.gain.value = 30; // Modulation depth
                lfo.connect(lfoGain);
                lfoGain.connect(filter.frequency);
                lfo.start();

                const oscGain = ctx.createGain();
                oscGain.gain.value = conf.gain;

                osc.connect(filter);
                filter.connect(oscGain);
                oscGain.connect(masterGain);
                osc.start();

                nodesRef.current.push(osc, filter, lfo, lfoGain, oscGain);
            });
            
            // --- LAYER 2: Brown Noise (Atmospheric Hiss) ---
            const bufferSize = 2 * ctx.sampleRate;
            const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const output = noiseBuffer.getChannelData(0);
            let lastOut = 0;
            
            // Simple Brown Noise generation
            for (let i = 0; i < bufferSize; i++) {
                const white = Math.random() * 2 - 1;
                output[i] = (lastOut + (0.02 * white)) / 1.02;
                lastOut = output[i];
                output[i] *= 3.5; // Compensate gain
            }
            
            const noiseSrc = ctx.createBufferSource();
            noiseSrc.buffer = noiseBuffer;
            noiseSrc.loop = true;
            
            const noiseFilter = ctx.createBiquadFilter();
            noiseFilter.type = 'lowpass';
            noiseFilter.frequency.value = 400; // Keep it low and dark
            
            const noiseGain = ctx.createGain();
            noiseGain.gain.value = 0.04;
            
            noiseSrc.connect(noiseFilter);
            noiseFilter.connect(noiseGain);
            noiseGain.connect(masterGain);
            noiseSrc.start();
            
            nodesRef.current.push(noiseSrc, noiseFilter, noiseGain);

        } catch (e) {
            console.error("Audio init failed", e);
        }

        return () => {
            if (audioCtxRef.current) {
                audioCtxRef.current.close();
                audioCtxRef.current = null;
                nodesRef.current = [];
            }
        };
    }, [enabled]);

    // Volume Management based on AppState
    useEffect(() => {
        if (!masterGainRef.current || !audioCtxRef.current) return;
        
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume();

        const gain = masterGainRef.current.gain;
        const now = ctx.currentTime;
        
        // Define Target Volumes
        let target = 0;
        switch (appState) {
            case AppState.IDLE:
                target = 0.4; // Prominent ambient
                break;
            case AppState.THINKING:
                target = 0.5; // Slightly louder tension
                break;
            case AppState.LISTENING: 
                target = 0.1; // Duck for user focus
                break;
            case AppState.SPEAKING:  
                target = 0.15; // Duck for TTS clarity
                break;
        }

        // Smooth Ramp
        gain.cancelScheduledValues(now);
        gain.setTargetAtTime(target, now, 0.5); // Time constant 0.5s

    }, [appState]);

    return null;
}

export default AmbientSound;