import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Plus,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { JAIS_LANGUAGES } from '../data/lessonsAndOffers';
import { JaisMessage } from '../types/heyYoo';

interface JaisViewProps {
  onBack: () => void;
}

interface JaisSessionRecord {
  id: string;
  language: string;
  title: string;
  messages: JaisMessage[];
}

const JAIS_STORAGE_KEY = 'heyyoo_jais_sessions_v1';

function loadSessions(): JaisSessionRecord[] {
  try {
    const raw = localStorage.getItem(JAIS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function pcmToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

export const JaisView: React.FC<JaisViewProps> = ({ onBack }) => {
  const [language, setLanguage] = useState('English');
  const [sessions, setSessions] = useState<JaisSessionRecord[]>(loadSessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => `jais_${Date.now()}`);
  const [messages, setMessages] = useState<JaisMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Voice conversation state
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string>('');
  const [dictating, setDictating] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  useEffect(() => {
    return () => {
      stopVoiceConversation();
    };
  }, []);

  const persistMessages = (nextMsgs: JaisMessage[], sessionId: string, lang: string) => {
    if (nextMsgs.length === 0) return;
    setSessions((prev) => {
      const title = nextMsgs[0].text.slice(0, 38) || 'JAIS Chat';
      const updated = prev.some((s) => s.id === sessionId)
        ? prev.map((s) =>
            s.id === sessionId ? { ...s, language: lang, messages: nextMsgs } : s,
          )
        : [{ id: sessionId, language: lang, title, messages: nextMsgs }, ...prev].slice(0, 20);
      try {
        localStorage.setItem(JAIS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota issues
      }
      return updated;
    });
  };

  const stopVoiceConversation = () => {
    wsRef.current?.close();
    wsRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    inputCtxRef.current?.close().catch(() => {});
    inputCtxRef.current = null;
    outputCtxRef.current?.close().catch(() => {});
    outputCtxRef.current = null;
    setVoiceActive(false);
    setVoiceStatus('');
  };

  const startVoiceConversation = async () => {
    if (voiceActive) {
      stopVoiceConversation();
      return;
    }

    setErrorMsg(null);
    setVoiceStatus('Requesting microphone...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/api/jais/live?language=${encodeURIComponent(language)}`,
      );
      wsRef.current = ws;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextPlayTimeRef.current = outputCtx.currentTime;

      setVoiceActive(true);
      setVoiceStatus('Connecting to JAIS Live...');

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.ready) {
            setVoiceStatus(`Listening in ${language}...`);
          }
          if (data.error) {
            setErrorMsg(data.error);
            stopVoiceConversation();
          }
          if (data.audio && outputCtxRef.current) {
            const float32 = base64ToFloat32(data.audio);
            const buf = outputCtxRef.current.createBuffer(1, float32.length, 24000);
            buf.copyToChannel(new Float32Array(float32), 0);
            const source = outputCtxRef.current.createBufferSource();
            source.buffer = buf;
            source.connect(outputCtxRef.current.destination);
            const now = outputCtxRef.current.currentTime;
            const startAt = Math.max(now, nextPlayTimeRef.current);
            source.start(startAt);
            nextPlayTimeRef.current = startAt + buf.duration;
          }
          if (data.inputTranscript) {
            const userMsg: JaisMessage = {
              id: `u_${Date.now()}`,
              role: 'user',
              text: data.inputTranscript,
              createdAt: new Date().toISOString(),
            };
            setMessages((prev) => {
              const next = [...prev, userMsg];
              persistMessages(next, activeSessionId, language);
              return next;
            });
          }
          if (data.outputTranscript) {
            const aiMsg: JaisMessage = {
              id: `a_${Date.now()}`,
              role: 'assistant',
              text: data.outputTranscript,
              createdAt: new Date().toISOString(),
            };
            setMessages((prev) => {
              const next = [...prev, aiMsg];
              persistMessages(next, activeSessionId, language);
              return next;
            });
          }
        } catch {
          // Ignore invalid socket JSON
        }
      };

      ws.onopen = () => {
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        source.connect(processor);
        processor.connect(inputCtx.destination);
        processor.onaudioprocess = (e) => {
          if (ws.readyState === WebSocket.OPEN) {
            const b64 = pcmToBase64(e.inputBuffer.getChannelData(0));
            ws.send(JSON.stringify({ audio: b64 }));
          }
        };
      };

      ws.onerror = () => {
        setErrorMsg('Live voice connection interrupted.');
        stopVoiceConversation();
      };

      ws.onclose = () => {
        setVoiceActive(false);
        setVoiceStatus('');
      };
    } catch {
      setErrorMsg('Microphone permission is needed for voice conversation.');
      stopVoiceConversation();
    }
  };

  const toggleDictation = async () => {
    if (dictating && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setDictating(false);
      return;
    }

    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1] || '';
          if (!base64) return;
          try {
            const res = await fetch('/api/jais/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }),
            });
            const json = await res.json();
            if (json.text) {
              setInput((prev) => (prev ? `${prev} ${json.text}` : json.text));
            } else if (json.error) {
              setErrorMsg(json.error);
            }
          } catch {
            setErrorMsg('Unable to transcribe audio while offline.');
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setDictating(true);
    } catch {
      setErrorMsg('Microphone access was denied.');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    const userMsg: JaisMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    const updatedMsgs = [...messages, userMsg];
    setMessages(updatedMsgs);
    setInput('');
    persistMessages(updatedMsgs, activeSessionId, language);

    if (!navigator.onLine) {
      setErrorMsg('JAIS requires an internet connection to answer new prompts.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/jais/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.reply) {
        setErrorMsg(json.error || 'JAIS could not respond right now.');
        return;
      }

      const aiMsg: JaisMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: json.reply,
        createdAt: new Date().toISOString(),
      };
      const withReply = [...updatedMsgs, aiMsg];
      setMessages(withReply);
      persistMessages(withReply, activeSessionId, language);
    } catch {
      setErrorMsg('Failed to connect to JAIS.');
    } finally {
      setLoading(false);
    }
  };

  const handleSpeak = async (text: string) => {
    try {
      const res = await fetch('/api/jais/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const json = await res.json();
      if (json.audioBase64) {
        const audio = new Audio(`data:${json.mimeType || 'audio/wav'};base64,${json.audioBase64}`);
        await audio.play();
      }
    } catch {
      // Ignore playback error
    }
  };

  const handleNewChat = () => {
    stopVoiceConversation();
    setActiveSessionId(`jais_${Date.now()}`);
    setMessages([]);
    setErrorMsg(null);
    setShowHistory(false);
  };

  return (
    <div className="flex flex-col h-full bg-[#F9F7F1]">
      <header className="px-4 sm:px-6 pt-4 pb-3 flex items-center gap-3 border-b border-[#EAE5DA]">
        <button
          type="button"
          onClick={() => {
            stopVoiceConversation();
            onBack();
          }}
          aria-label="Back from JAIS"
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#17211E] hover:bg-[#EFECE3]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="w-11 h-11 rounded-full bg-[#E3EFEA] text-[#115E59] flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-xl font-extrabold text-[#17211E] leading-tight">
            JAIS
          </h1>
          <p className="text-xs text-[#5A6560]">Your multilingual AI assistant</p>
        </div>
      </header>

      <div className="px-4 sm:px-6 pt-3 pb-2 space-y-2.5">
        <div>
          <button
            type="button"
            onClick={startVoiceConversation}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              voiceActive
                ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                : 'bg-white border border-[#DED8CB] text-[#17211E] hover:bg-[#F3EFE5]'
            }`}
          >
            {voiceActive ? <PhoneOff className="w-4 h-4" /> : <PhoneCall className="w-4 h-4" />}
            {voiceActive ? 'End voice conversation' : 'Voice conversation'}
          </button>
          {voiceStatus && (
            <span className="ml-3 text-xs text-[#115E59] font-medium">{voiceStatus}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Select JAIS language"
            className="min-h-[42px] rounded-full bg-white border border-[#DED8CB] px-4 text-sm font-medium text-[#17211E] focus:outline-none focus:border-[#115E59]"
          >
            {JAIS_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNewChat}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-white border border-[#DED8CB] px-4 text-sm font-medium text-[#17211E] hover:bg-[#F3EFE5]"
          >
            <Plus className="w-4 h-4" />
            New
          </button>

          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-white border border-[#DED8CB] px-4 text-sm font-medium text-[#17211E] hover:bg-[#F3EFE5]"
          >
            History ({sessions.length})
          </button>
        </div>

        {showHistory && (
          <div className="bg-white border border-[#E5E0D5] rounded-2xl p-3 space-y-1.5 max-h-48 overflow-y-auto">
            {sessions.length === 0 ? (
              <p className="text-xs text-[#5A6560] px-2 py-2">No previous JAIS chats yet.</p>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveSessionId(s.id);
                    setLanguage(s.language);
                    setMessages(s.messages);
                    setShowHistory(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#F9F7F1] text-sm text-[#17211E] flex items-center justify-between gap-2"
                >
                  <span className="truncate font-medium">{s.title}</span>
                  <span className="text-xs text-[#5A6560] shrink-0">{s.language}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3">
        <div className="min-h-full rounded-3xl bg-white/70 border border-[#EAE5DA] p-4 sm:p-6 flex flex-col">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
              <Sparkles className="w-10 h-10 text-[#115E59] mb-4" />
              <h2 className="font-display text-lg font-bold text-[#17211E]">Talk with JAIS</h2>
              <p className="mt-2 text-sm text-[#5A6560] max-w-xs">
                Choose a language, start a conversation, or use the microphone to dictate.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#115E59] text-white rounded-br-md'
                          : 'bg-[#F9F7F1] border border-[#E5E0D5] text-[#17211E] rounded-bl-md'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(msg.text)}
                          aria-label="Listen to JAIS reply"
                          className="mt-2 inline-flex items-center gap-1 text-xs text-[#115E59] font-medium hover:underline"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Listen
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {loading && (
                <div className="text-xs text-[#5A6560] px-2">JAIS is thinking...</div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="mx-4 sm:mx-6 mb-2 rounded-xl bg-red-50 border border-red-200 px-4 py-2 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="px-4 sm:px-6 pb-4 pt-2">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleDictation}
            aria-label={dictating ? 'Stop voice dictation' : 'Start voice dictation'}
            className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              dictating
                ? 'bg-[#DC2626] text-white'
                : 'bg-[#EFECE3] text-[#17211E] hover:bg-[#E5E0D5]'
            }`}
          >
            {dictating ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message JAIS..."
            aria-label="Message JAIS"
            className="flex-1 min-h-[46px] rounded-full bg-white border border-[#DED8CB] px-5 text-sm text-[#17211E] placeholder:text-[#7B8580] focus:outline-none focus:border-[#115E59]"
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message to JAIS"
            className="w-11 h-11 rounded-full bg-[#4F8F84] hover:bg-[#115E59] text-white flex items-center justify-center shrink-0 disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
        <p className="mt-2 text-center text-[11px] text-[#6B7671]">
          JAIS can make mistakes. Voice input and spoken replies depend on your browser.
        </p>
      </div>
    </div>
  );
};
