import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ClipboardPaste,
  ImageUp,
  Loader2,
  Mic,
  MicOff,
  SearchCheck,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AnalysisResultCard } from '../components/AnalysisResultCard.tsx';
import { PWAInstallBanner } from '../components/PWAInstallBanner.tsx';
import { INITIAL_TRENDING_SCAMS } from '../data/trendingScams.ts';
import { getOptionalIdToken } from '../lib/firebase.ts';
import {
  buildOfflineAnalysisResult,
  runInstantPreCheck,
} from '../lib/instantPreCheck.ts';
import { sanitizeUserText } from '../lib/piiMasker.ts';
import type { AnalysisResponse, TrendingScamItem } from '../types/scam.ts';

interface HomePageProps {
  initialSampleMessage?: string;
  onConsumeInitialSample?: () => void;
  onNavigate: (path: string) => void;
}

interface PresetScam {
  id: string;
  label: string;
  text: string;
}

const PRESET_SCAMS: PresetScam[] = [
  {
    id: 'challan',
    label: 'Fake E-Challan (.apk)',
    text: 'KERALA MVD NOTICE: Vehicle KL-07-CD-4821 has pending e-Challan fine Rs.2000 for overspeeding. Download and install mParivahan_Vahan.apk immediately to pay before court notice: https://bit.ly/kerala-mvd-apk',
  },
  {
    id: 'kseb',
    label: 'KSEB Disconnection',
    text: 'Dear consumer, your KSEB electricity power will be disconnected tonight at 9.30 PM because your previous month bill was not updated. Immediately call KSEB officer +91 9847012345 for Consumer No: 1155443322110.',
  },
  {
    id: 'digital-arrest',
    label: 'Digital Arrest (CBI)',
    text: 'TRAI Urgent Notice: Your mobile 9876543210 and Aadhaar 4567 8912 3456 are linked to an illegal FedEx parcel. Stay on Skype video call under Digital Arrest with CBI officer or arrest warrant will be executed.',
  },
  {
    id: 'upi',
    label: 'UPI Cashback Trap',
    text: 'Chetta ningalkku GPay scratch cardil Rs.4,999 cashback kittiyittund! Claim cheyyan link click cheythu UPI PIN enter cheyyuka: ramesh99@okaxis',
  },
  {
    id: 'job',
    label: 'Fake Job Offer',
    text: 'Part time work from home offer! Veetil irunnu daily Rs.3500 to Rs.6000 earn cheyyam. Simple YouTube like task on Telegram. Message +91 9123456789 now.',
  },
];

const INITIAL_TRENDING_ITEMS: TrendingScamItem[] = INITIAL_TRENDING_SCAMS.map(
  (scam, idx) => ({
    id: idx + 1,
    ...scam,
    updatedAt: '',
  }),
);

const ALLOWED_OCR_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_OCR_FILE_BYTES = 10 * 1024 * 1024;

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function isSupportedImageFile(file: File): boolean {
  if (ALLOWED_OCR_MIME.has(file.type)) return true;
  if (file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif)$/i.test(file.name);
}

async function compressImageForUpload(
  file: File,
): Promise<{ base64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Invalid image'));
      image.src = objectUrl;
    });

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || 800) * scale));
    const targetH = Math.max(1, Math.round((img.height || 800) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) {
      throw new Error('Failed to encode screenshot');
    }

    return {
      base64: dataUrl.slice(commaIdx + 1),
      mimeType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const HomePage: React.FC<HomePageProps> = ({
  initialSampleMessage,
  onConsumeInitialSample,
  onNavigate,
}) => {
  const [message, setMessage] = useState('');
  const [sourceType, setSourceType] = useState<'text' | 'ocr' | 'voice'>('text');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [ocrStatus, setOcrStatus] = useState<string>('Reading screenshot...');
  const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<'ml-IN' | 'en-IN'>('ml-IN');
  const [showSamples, setShowSamples] = useState(false);
  const [expandedScamSlug, setExpandedScamSlug] = useState<string | null>(null);
  const [inputNotice, setInputNotice] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [trendingScams, setTrendingScams] = useState<TrendingScamItem[]>(
    INITIAL_TRENDING_ITEMS,
  );

  const shouldReduceMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const resultSectionRef = useRef<HTMLDivElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (initialSampleMessage) {
      setMessage(initialSampleMessage);
      setSourceType('text');
      setResult(null);
      setApiError(null);
      onConsumeInitialSample?.();
    }
  }, [initialSampleMessage, onConsumeInitialSample]);

  useEffect(() => {
    document.title = 'Suraksha AI (സുരക്ഷ AI) – Kerala Scam & Digital Arrest Checker';
    let active = true;
    fetch('/api/trending')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.scams) && data.scams.length > 0) {
          setTrendingScams(data.scams);
        }
      })
      .catch(() => {});

    if (typeof window !== 'undefined' && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const sharedParts = [params.get('title'), params.get('text'), params.get('url')]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter(Boolean);
      const combined = sanitizeUserText(sharedParts.join(' '));
      if (combined.length >= 4) {
        setMessage(combined);
        setSourceType('text');
        window.history.replaceState({}, '', '/');
        void runTextAnalysis(combined, 'text');
      }
    }

    return () => {
      active = false;
    };
  }, []);

  const instantCheck = useMemo(() => runInstantPreCheck(message), [message]);

  const handlePasteClipboard = async () => {
    setInputNotice(null);
    setApiError(null);
    try {
      if (!navigator.clipboard?.readText) {
        setInputNotice('Long-press inside the box above and tap Paste.');
        return;
      }
      const clipText = await navigator.clipboard.readText();
      const cleaned = sanitizeUserText(clipText);
      if (!cleaned) {
        setInputNotice('Clipboard is empty. Copy a suspicious message first.');
        return;
      }
      setMessage(cleaned);
      setSourceType('text');
      setResult(null);
    } catch {
      setInputNotice('Long-press inside the box above and tap Paste.');
    }
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      if (recordingStreamRef.current) {
        recordingStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const clearScreenshotPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setScreenshotPreviewUrl(null);
  };

  const runTextAnalysis = async (
    rawText: string,
    mode: 'text' | 'ocr' | 'voice',
  ) => {
    const trimmed = sanitizeUserText(rawText);
    if (trimmed.length < 4) {
      setApiError('Please paste, upload, or type a message first.');
      return;
    }

    setIsAnalyzing(true);
    setApiError(null);
    setInputNotice(null);

    const applyOfflineFallback = () => {
      const offlineResult = buildOfflineAnalysisResult(trimmed, mode);
      setResult(offlineResult);
      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      applyOfflineFallback();
      setIsAnalyzing(false);
      return;
    }

    try {
      const token = await getOptionalIdToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: trimmed,
          sourceType: mode,
          saveToDataset: true,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        if (response.status >= 500 || response.status === 429) {
          applyOfflineFallback();
          return;
        }
        setApiError(data.error || 'Unable to check right now. Please try again.');
        return;
      }

      setResult(data as AnalysisResponse);
      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch {
      applyOfflineFallback();
    } finally {
      setIsAnalyzing(false);
    }
  };

  const runLocalTesseractFallback = async (file: File): Promise<string> => {
    let worker: {
      recognize: (img: File) => Promise<{ data: { text: string } }>;
      terminate: () => Promise<unknown>;
    } | null = null;
    try {
      const { createWorker } = await import('tesseract.js');
      const logger = (m: { status: string; progress?: number }) => {
        if (typeof m.progress === 'number') {
          if (m.status === 'recognizing text') {
            setOcrStatus('Extracting text offline...');
            setOcrProgress(Math.max(45, Math.min(95, Math.round(45 + m.progress * 50))));
          } else {
            setOcrStatus('Preparing offline reader...');
            setOcrProgress(Math.max(20, Math.min(44, Math.round(20 + m.progress * 24))));
          }
        }
      };

      try {
        worker = await createWorker('eng+mal', 1, { logger });
      } catch {
        worker = await createWorker('eng', 1, { logger });
      }

      const {
        data: { text },
      } = await worker.recognize(file);
      return sanitizeUserText(text);
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // ignore cleanup error
        }
      }
    }
  };

  const processScreenshotFile = async (file: File) => {
    setInputNotice(null);
    setApiError(null);
    setResult(null);

    if (!isSupportedImageFile(file)) {
      setInputNotice('Please select a PNG, JPG, or WebP screenshot image.');
      return;
    }

    if (file.size > MAX_OCR_FILE_BYTES) {
      setInputNotice('Image is too large. Please choose a screenshot under 10 MB.');
      return;
    }

    clearScreenshotPreview();
    const previewUrl = URL.createObjectURL(file);
    previewUrlRef.current = previewUrl;
    setScreenshotPreviewUrl(previewUrl);
    setSourceType('ocr');
    setOcrStatus('Preparing screenshot...');
    setOcrProgress(18);

    try {
      const compressed = await compressImageForUpload(file);
      setOcrStatus('Reading & checking screenshot...');
      setOcrProgress(55);

      const token = await getOptionalIdToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/analyze-image', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
          saveToDataset: true,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        setOcrProgress(100);
        if (typeof data.maskedText === 'string' && data.maskedText.trim()) {
          setMessage(data.maskedText);
        }
        setResult(data as AnalysisResponse);
        setTimeout(() => {
          resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
        return;
      }

      if (response.status === 400 && data?.error) {
        setApiError(data.error);
        return;
      }
      throw new Error(data?.error || 'Vision check unavailable');
    } catch {
      try {
        const extracted = await runLocalTesseractFallback(file);
        if (!extracted || extracted.length < 4) {
          setInputNotice('Could not read text clearly. Try cropping closer or paste the message.');
          return;
        }
        setMessage(extracted);
        await runTextAnalysis(extracted, 'ocr');
      } catch {
        setApiError('Could not check screenshot right now. Please try again or paste the text.');
      }
    } finally {
      setOcrProgress(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processScreenshotFile(file);
  };

  const analyzeRecordedAudioBlob = async (blob: Blob, mimeType: string) => {
    setIsAnalyzing(true);
    setApiError(null);
    setInputNotice(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('Failed to read audio'));
        reader.onerror = () => reject(new Error('Failed to read audio'));
        reader.readAsDataURL(blob);
      });

      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) throw new Error('Invalid audio encoding');
      const audioBase64 = dataUrl.slice(commaIdx + 1);

      const token = await getOptionalIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch('/api/analyze-audio', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || 'audio/webm',
          saveToDataset: true,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setApiError(data.error || 'Could not understand the voice recording. Please try again.');
        return;
      }

      if (typeof data.maskedText === 'string' && data.maskedText.trim()) {
        setMessage(data.maskedText);
      }
      setSourceType('voice');
      setResult(data as AnalysisResponse);
      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch {
      setApiError('Unable to check voice recording right now. Please type or paste the message.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleToggleVoice = async () => {
    setInputNotice(null);
    setApiError(null);

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    if (isListening && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance })
        .SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }
      ).webkitSpeechRecognition;

    if (SpeechRecognitionCtor) {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = voiceLang;
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript + ' ';
        }
        setMessage(sanitizeUserText(transcript));
        setSourceType('voice');
        setResult(null);
      };

      recognition.onerror = () => {
        setIsListening(false);
        setInputNotice('Allow microphone permission and speak clearly.');
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
      return;
    }

    // Universal fallback for Safari / iOS / Firefox using MediaRecorder + Gemini Audio
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setInputNotice('Microphone recording is not available in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;
      audioChunksRef.current = [];

      const preferredTypes = ['audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenType =
        preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recordingStreamRef.current = null;
        mediaRecorderRef.current = null;
        const mime = recorder.mimeType || chosenType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mime });
        audioChunksRef.current = [];
        if (audioBlob.size > 500) {
          void analyzeRecordedAudioBlob(audioBlob, mime);
        }
      };

      mediaRecorderRef.current = recorder;
      setIsListening(true);
      setInputNotice('Speak in Malayalam or English, then tap Stop to check.');
      recorder.start();

      setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
          setIsListening(false);
        }
      }, 45_000);
    } catch {
      setIsListening(false);
      setInputNotice('Allow microphone permission to describe the call or message.');
    }
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await runTextAnalysis(message, sourceType);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Focused Single-Column Scanner Workspace */}
      <section className="space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight leading-tight">
            Check Any Suspicious Message
          </h1>
          <p className="text-base sm:text-lg text-slate-600 font-medium">
            വ്യാജ ചലാൻ, KSEB ഭീഷണി, ഡിജിറ്റൽ അറസ്റ്റ് എന്നിവ ഉടൻ പരിശോധിക്കാം.
          </p>
        </div>

        <form
          onSubmit={handleAnalyze}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden focus-within:border-teal-700 transition-colors"
        >
          <label htmlFor="scam-input" className="sr-only">
            Paste suspicious SMS, WhatsApp message, or screenshot
          </label>
          <textarea
            id="scam-input"
            rows={4}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (sourceType !== 'text') setSourceType('text');
            }}
            onPaste={(e) => {
              const items = e.clipboardData?.items;
              if (!items) return;
              for (let i = 0; i < items.length; i++) {
                if (items[i].type.startsWith('image/')) {
                  const pastedFile = items[i].getAsFile();
                  if (pastedFile) {
                    e.preventDefault();
                    void processScreenshotFile(pastedFile);
                    return;
                  }
                }
              }
            }}
            placeholder="Paste WhatsApp/SMS message or screenshot, or describe a suspicious call..."
            className="w-full p-4 sm:p-5 text-base sm:text-lg text-slate-950 placeholder:text-slate-400 bg-transparent focus:outline-none resize-y min-h-[124px]"
          />

          {/* Inline Screenshot Upload & OCR Progress */}
          {(screenshotPreviewUrl || ocrProgress !== null) && (
            <div className="mx-4 mb-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              {screenshotPreviewUrl && (
                <img
                  src={screenshotPreviewUrl}
                  alt="Uploaded screenshot preview"
                  className="w-12 h-12 rounded-lg object-cover border border-slate-300 shrink-0"
                />
              )}
              <div className="flex-1 min-w-0">
                {ocrProgress !== null ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-teal-900">
                      <span>{ocrStatus}</span>
                      <span className="tabular-nums">{ocrProgress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-teal-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-700 transition-all duration-300"
                        style={{ width: `${ocrProgress}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm font-semibold text-slate-700 truncate">
                    Screenshot uploaded · Text extracted
                  </p>
                )}
              </div>
              {ocrProgress === null && screenshotPreviewUrl && (
                <button
                  type="button"
                  onClick={clearScreenshotPreview}
                  aria-label="Remove uploaded screenshot"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Instant <10ms Pre-Check Alert */}
          {instantCheck.flags.length > 0 && (
            <div
              role="alert"
              className={`mx-4 mb-3 rounded-xl border px-3.5 py-2.5 text-sm font-semibold flex items-start gap-2 ${
                instantCheck.hasCriticalThreat
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {instantCheck.hasCriticalThreat ? (
                <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{instantCheck.flags.map((f) => f.labelMl).join(' · ')}</span>
            </div>
          )}

          {inputNotice && (
            <p className="mx-4 mb-3 text-sm font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
              {inputNotice}
            </p>
          )}

          {apiError && (
            <div
              role="alert"
              className="mx-4 mb-3 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-red-900"
            >
              <span>{apiError}</span>
              <button
                type="button"
                onClick={() => handleAnalyze()}
                disabled={isAnalyzing}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Collapsible Sample Chips */}
          <AnimatePresence initial={false}>
            {showSamples && (
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="mx-4 mb-3 flex flex-wrap gap-1.5"
              >
                {PRESET_SCAMS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setMessage(preset.text);
                      setSourceType('text');
                      setResult(null);
                      setApiError(null);
                      setShowSamples(false);
                    }}
                    className="min-h-[38px] px-3 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-600 text-xs sm:text-sm font-semibold text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Unified Card Action Toolbar */}
          <div className="border-t border-slate-200 bg-slate-50/80 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ClipboardPaste className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Paste</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={ocrProgress !== null}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <ImageUp className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Screenshot</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleScreenshotUpload}
                className="hidden"
                aria-label="Upload WhatsApp or SMS screenshot"
              />

              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isListening
                      ? 'bg-red-700 text-white'
                      : 'text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>Voice</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceLang((prev) => (prev === 'ml-IN' ? 'en-IN' : 'ml-IN'))}
                  title="Switch voice language"
                  aria-label="Switch voice language"
                  className="min-h-[44px] px-2.5 border-l border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  {voiceLang === 'ml-IN' ? 'ML' : 'EN'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSamples((s) => !s)}
                aria-expanded={showSamples}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-teal-800 hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Samples</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    showSamples ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <button
              type="submit"
              disabled={isAnalyzing || ocrProgress !== null || message.trim().length < 4}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500 text-white text-sm sm:text-base font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-auto"
            >
              {isAnalyzing || ocrProgress !== null ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <SearchCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Check Message</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* AI Analysis Output */}
      {result && (
        <div ref={resultSectionRef}>
          <AnalysisResultCard
            result={result}
            onRetryWithAi={() => void runTextAnalysis(message, sourceType)}
          />
        </div>
      )}

      {/* Quiet Install Prompt (Only when supported on device) */}
      <PWAInstallBanner />

      {/* Minimal Hairline-Divided Kerala Scam Advisories */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-950">
            Common Kerala Scams (പ്രധാന തട്ടിപ്പുകൾ)
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/guide')}
            className="inline-flex items-center gap-1 text-sm font-bold text-teal-800 hover:underline cursor-pointer whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <span>Safety Guide</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200 overflow-hidden">
          {trendingScams.map((scam) => {
            const isExpanded = expandedScamSlug === scam.slug;
            return (
              <article key={scam.slug} className="px-4 sm:px-5 py-4 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-semibold text-slate-500">
                      {scam.category}
                    </p>
                    <h3 className="text-base font-bold text-slate-950 leading-snug">
                      {scam.titleMl}
                    </h3>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedScamSlug((prev) =>
                          prev === scam.slug ? null : scam.slug,
                        )
                      }
                      className="min-h-[44px] text-sm font-semibold text-slate-600 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                    >
                      {isExpanded ? 'Hide' : 'Summary'}
                    </button>

                    <a
                      href={`/scam/${scam.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/scam/${scam.slug}`);
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1 text-sm font-bold text-teal-800 hover:underline whitespace-nowrap"
                    >
                      <span>Read Guide</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.p
                      initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="text-sm text-slate-700 leading-relaxed"
                    >
                      {scam.summaryMl}
                    </motion.p>
                  )}
                </AnimatePresence>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
