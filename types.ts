export enum AppState {
  IDLE = 'IDLE',
  LISTENING = 'LISTENING',
  THINKING = 'THINKING',
  SPEAKING = 'SPEAKING',
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface ParticleConfig {
  count: number;
  size: number;
  color: string;
  spread: number;
}

export interface GeminiResponse {
  answer: string;      // The full text for TTS
  displayText: string; // Short text OR Emoji for 3D morphing
  sentiment?: 'neutral' | 'positive' | 'negative' | 'alert';
  hexColor?: string;   // Specific hex code for the visual subject (e.g. #FF0000 for Mars)
}

export type VisualizerMode = 'SPHERE' | 'TEXT' | 'WAVE';

export interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: SpeechRecognition, ev: Event) => any) | null;
  onresult: ((this: SpeechRecognition, ev: any) => any) | null;
  onerror: ((this: SpeechRecognition, ev: any) => any) | null;
  onend: ((this: SpeechRecognition, ev: Event) => any) | null;
}