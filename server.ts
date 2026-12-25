import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';
const OFFICIAL_INVITE_EMAIL = (
  process.env.INVITE_EMAIL_USER?.trim() || 'heyyoo.invites@gmail.com'
);

function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY;
}

const ai = new GoogleGenAI({
  apiKey: getApiKey(),
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const liveAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function isValidEmailAddress(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 200 || /[\r\n]/.test(trimmed)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

function sanitizeInviteUrl(rawUrl: unknown): string {
  const fallback = process.env.APP_URL?.trim() || 'https://hey-yoo.app';
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return fallback;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'hey-yoo' });
  });

  // Official Invite Email status (never exposes passwords)
  app.get('/api/invite/status', (_req, res) => {
    const configured = Boolean(process.env.GMAIL_APP_PASSWORD?.trim());
    res.json({
      configured,
      senderEmail: OFFICIAL_INVITE_EMAIL,
    });
  });

  // Send Hey Yoo email invite (uses server Gmail SMTP if configured, otherwise returns clean client handoff)
  app.post('/api/invite/send-email', async (req, res) => {
    try {
      const appPassword = process.env.GMAIL_APP_PASSWORD?.trim();
      const recipientEmail = req.body?.recipientEmail;
      if (!isValidEmailAddress(recipientEmail)) {
        return res.status(400).json({
          error: 'Enter a valid email address for the person you want to invite.',
        });
      }

      const rawName = typeof req.body?.inviterName === 'string' ? req.body.inviterName : 'A friend';
      const inviterName = rawName.replace(/[\r\n]/g, ' ').trim().slice(0, 80) || 'A friend';
      const inviteUrl = sanitizeInviteUrl(req.body?.inviteUrl);

      if (!appPassword) {
        return res.json({
          ok: false,
          fallback: 'client',
          configured: false,
          senderEmail: OFFICIAL_INVITE_EMAIL,
        });
      }

      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: OFFICIAL_INVITE_EMAIL,
          pass: appPassword,
        },
      });

      const plainText = [
        `${inviterName} invited you to Hey Yoo!`,
        '',
        'Join for private chats, voice calls, video calls, and JAIS multilingual AI.',
        '',
        `Open Hey Yoo: ${inviteUrl}`,
        '',
        `Sent via Hey Yoo Invites (${OFFICIAL_INVITE_EMAIL}).`,
      ].join('\n');

      await transporter.sendMail({
        from: `Hey Yoo Invites <${OFFICIAL_INVITE_EMAIL}>`,
        to: recipientEmail.trim(),
        subject: `${inviterName} invited you to Hey Yoo`,
        text: plainText,
      });

      return res.json({
        ok: true,
        senderEmail: OFFICIAL_INVITE_EMAIL,
        to: recipientEmail.trim(),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to send invite email';
      console.error('Invite email error:', msg);
      return res.json({
        ok: false,
        fallback: 'client',
        senderEmail: OFFICIAL_INVITE_EMAIL,
      });
    }
  });

  // JAIS Multilingual Chat endpoint (server-side Interactions API)
  app.post('/api/jais/chat', async (req, res) => {
    try {
      const apiKey = getApiKey();
      if (!apiKey) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
      }

      const { message, language = 'English', history = [] } = req.body ?? {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Message text is required.' });
      }

      const trimmedMessage = message.trim().slice(0, 2000);
      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 50) : 'English';

      const systemInstruction = `You are JAIS, the warm, helpful multilingual AI assistant inside the Hey Yoo messaging app.
The user's selected language is ${safeLanguage}. Respond primarily in ${safeLanguage} unless they explicitly ask you to translate or switch languages.
Be natural, concise, respectful, and helpful.`;

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-10)
            .filter(
              (item): item is { role: 'user' | 'assistant'; text: string } =>
                Boolean(item) &&
                (item.role === 'user' || item.role === 'assistant') &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0,
            )
        : [];

      const historyPrompt =
        recentHistory.length > 0
          ? `${recentHistory
              .map((h) => `${h.role === 'user' ? 'User' : 'JAIS'}: ${h.text.slice(0, 1000)}`)
              .join('\n')}\nUser: ${trimmedMessage}`
          : trimmedMessage;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: historyPrompt,
        system_instruction: systemInstruction,
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        return res.status(502).json({ error: 'JAIS returned an empty response.' });
      }

      return res.json({ reply });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Failed to reach JAIS';
      console.error('JAIS chat error:', errMsg);
      return res.status(500).json({ error: errMsg });
    }
  });

  // JAIS Speech Synthesis (TTS)
  app.post('/api/jais/tts', async (req, res) => {
    try {
      const apiKey = getApiKey();
      if (!apiKey) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const { text, language = 'en-US' } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Text is required for speech generation.' });
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: text.trim().slice(0, 1000),
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Warm, friendly conversational assistant',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: typeof language === 'string' ? language : 'en-US',
              voice: 'Zephyr',
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ error: 'No audio returned by TTS model.' });
      }

      return res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'TTS error';
      console.error('JAIS TTS error:', errMsg);
      return res.status(500).json({ error: errMsg });
    }
  });

  // JAIS Audio Transcription
  app.post('/api/jais/transcribe', async (req, res) => {
    try {
      const apiKey = getApiKey();
      if (!apiKey) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const { audioBase64, mimeType = 'audio/webm' } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'audioBase64 is required.' });
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: typeof mimeType === 'string' ? mimeType : 'audio/webm',
          },
          {
            type: 'text',
            text: 'Transcribe the spoken words accurately. Return only the transcription.',
          },
        ],
        store: false,
      });

      return res.json({ text: interaction.output_text?.trim() || '' });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Transcription error';
      console.error('JAIS transcribe error:', errMsg);
      return res.status(500).json({ error: errMsg });
    }
  });

  const server = http.createServer(app);

  // WebSocket bridge for real-time JAIS Voice Conversation (Gemini Live API)
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`).pathname;
    if (pathname !== '/api/jais/live') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      clientWs.send(JSON.stringify({ error: 'GEMINI_API_KEY is not configured.' }));
      clientWs.close();
      return;
    }

    const url = new URL(req.url || '/api/jais/live', `http://${req.headers.host || 'localhost'}`);
    const language = (url.searchParams.get('language') || 'English').slice(0, 50);

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    try {
      session = await liveAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: `You are JAIS, a warm, helpful multilingual AI assistant inside Hey Yoo. Speak primarily in ${language}. Keep spoken responses concise and conversational.`,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ error: err?.message || 'Live session error' }));
            }
          },
        },
      });

      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ ready: true }));
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to start live voice session';
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: msg }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const parsed = JSON.parse(raw.toString());
        if (parsed.audio) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (parsed.text) {
          session.sendRealtimeInput({ text: String(parsed.text).slice(0, 1000) });
        }
      } catch {
        // Ignore malformed client payloads
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close();
      } catch {
        // Ignore close errors
      }
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: PORT,
        allowedHosts: ['.run.app', 'localhost', '127.0.0.1'],
        hmr: false,
        ws: {
          server,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
          if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Hey Yoo server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Hey Yoo server:', err);
  process.exit(1);
});
