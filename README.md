# Astral J.A.R.V.I.S.

A production-ready React + Three.js voice assistant powered by Google Gemini. This application features a high-performance GPGPU particle system that morphs from a listening sphere into 3D text based on AI responses.

## Features

- **Gemini 2.5 Flash Integration**: Low-latency natural language understanding.
- **3D Particle System**: 45,000+ interactive particles (Desktop) using Three.js custom shaders.
- **Morphing Pipeline**: Procedural text-to-coordinate mapping transforms the particle cloud into readable words.
- **Voice I/O**: Web Speech API for recognition and synthesis (extensible to Cloud TTS).
- **Responsive**: Mobile fallback with reduced particle counts and optimized bloom.

## Setup & Installation

### 1. Client (React)

```bash
# Install dependencies (assuming you have a Vite React TS boilerplate)
npm install three @types/three @google/genai framer-motion clsx tailwind-merge

# Start Dev Server
npm run dev
```

### 2. Backend (Proxy)

Security Note: **Never embed your Gemini API Key in the frontend code.**
This project includes an example proxy in `api/proxy.js`.

1. Get an API Key from [Google AI Studio](https://aistudio.google.com/).
2. Create a `.env` file in the root:
   ```
   GEMINI_API_KEY=your_key_here
   ```
3. Run the proxy (or deploy to Vercel/Netlify Functions):
   ```bash
   node api/proxy.js
   ```

### 3. Usage

1. Open the app in a browser (Chrome recommended for Web Speech API support).
2. Allow Microphone permissions.
3. Click the mic icon or press Spacebar (if configured) to talk.
4. Say "Hello Jarvis" or ask a question.
5. Watch the sphere morph into the keyword of the answer while speaking the full response.

## Architecture

- **`src/three`**: Contains the raw Three.js logic and GLSL shaders. We separate this from React to prevent garbage collection hiccups during frames.
- **`src/utils/textBitmap.ts`**: The core "magic". It draws text to an invisible 2D canvas, scans pixel data, and generates a Float32Array of target positions for the GPU to interpolate towards.
- **`src/services`**: Handles API communication.
- **`App.tsx`**: Orchestrates state (IDLE -> LISTENING -> THINKING -> SPEAKING).

## Deployment

**Vercel/Netlify**:
1. Commit repo.
2. Add `GEMINI_API_KEY` to Environment Variables in the project settings.
3. If using Next.js/Vercel, move `api/proxy.js` logic to `pages/api/chat.ts` or `app/api/chat/route.ts`.

## Customization

- **Colors**: Edit `constants.ts` and `tailwind.config.js`.
- **Particles**: Adjust `PARTICLE_COUNT` in `constants.ts`.
- **Personality**: Edit `SYSTEM_INSTRUCTION` in `api/proxy.js`.
