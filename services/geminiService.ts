import { GoogleGenAI } from "@google/genai";
import { GeminiResponse } from '../types';
import { SYSTEM_INSTRUCTION } from '../constants';

/**
 * Direct client-side integration for the demo environment.
 * Uses process.env.API_KEY injected by the runtime.
 */
export const sendMessageToGemini = async (text: string): Promise<GeminiResponse> => {
  try {
    // Initialize the Gemini SDK directly with the environment key
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    // Generate content using Gemini 2.5 Flash
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: text,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json"
      }
    });

    const responseText = response.text;
    
    if (!responseText) {
        throw new Error("Received empty response from Gemini.");
    }

    // Parse the JSON response
    let parsed: GeminiResponse;
    try {
        parsed = JSON.parse(responseText);
    } catch (e) {
        // Handle cases where the model might wrap JSON in markdown code blocks
        const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        parsed = JSON.parse(cleanJson);
    }

    return parsed;

  } catch (error) {
    console.error("Gemini Service Error:", error);
    return {
      answer: "I am unable to establish a connection to the Gemini network. Please verify your API key.",
      displayText: "NETWORK ERROR",
      sentiment: "alert"
    };
  }
};

export const synthesizeSpeech = async (text: string): Promise<ArrayBuffer | null> => {
    // In a full implementation, this calls the Gemini TTS model.
    // For this client-side demo, we return null to trigger the browser's native SpeechSynthesis fallback in App.tsx.
    return new Promise((resolve) => {
       resolve(null);
    });
};