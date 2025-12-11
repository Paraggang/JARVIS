// This file represents a serverless function (e.g., Vercel API Route or Express Server)
// Place this in an 'api' folder or separate backend repo.

import { GoogleGenAI } from "@google/genai";
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Initialize Gemini
// CRITICAL: Ensure process.env.API_KEY is set in your server environment
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SYSTEM_INSTRUCTION = `
You are J.A.R.V.I.S.
Response format strictly JSON:
{
  "answer": "The spoken response.",
  "displayText": "VISUAL_TEXT",
  "sentiment": "neutral"
}
Keep "displayText" to max 2-4 words, uppercase.
Keep "answer" under 30 words.
`;

app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message required' });
    }

    // Call Gemini 2.5 Flash
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: message,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json"
      }
    });

    const text = response.text;
    res.json({ text }); // Send back the raw text (which is JSON string)

  } catch (error) {
    console.error('Gemini API Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Proxy server running on port ${PORT}`);
});