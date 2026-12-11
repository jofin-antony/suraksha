import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileText,
  LifeBuoy,
  Loader2,
  PhoneCall,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Square,
  UserCheck,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { auth, getOptionalIdToken, logOut, signInWithGoogle } from '../lib/firebase.ts';
import {
  buildCybercrimeComplaintDraft,
  buildGuardianAlertText,
  fetchGuardianFromCloud,
  getRecoveryPlaybook,
  loadFamilyGuardian,
  normalizeIndianPhone,
  saveFamilyGuardian,
  saveGuardianToCloud,
  type FamilyGuardian,
} from '../lib/scamActionPlaybooks.ts';
import {
  buildWhatsAppShareText,
  generateWarningCardDataUrl,
} from '../lib/warningCardCanvas.ts';
import type { AnalysisResponse } from '../types/scam.ts';

interface AnalysisResultCardProps {
  result: AnalysisResponse;
  onRetryWithAi?: () => void;
}

type ActivePanel = 'none' | 'recovery' | 'complaint' | 'guardian' | 'details' | 'card';

function renderHighlightedText(text: string, redFlags: string[]): React.ReactNode {
  const validFlags = redFlags
    .map((f) => f.trim())
    .filter((f) => f.length >= 3)
    .slice(0, 8);

  if (validFlags.length === 0) {
    return text;
  }

  const escaped = validFlags.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const isMatch = validFlags.some(
      (flag) => flag.toLowerCase() === part.toLowerCase(),
    );
    if (isMatch) {
      return (
        <mark
          key={idx}
          className="bg-red-200 text-red-950 font-bold px-1.5 py-0.5 rounded"
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const AnalysisResultCard: React.FC<AnalysisResultCardProps> = ({
  result,
  onRetryWithAi,
}) => {
  const [audioState, setAudioState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [complaintCopied, setComplaintCopied] = useState(false);

  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [guardian, setGuardian] = useState<FamilyGuardian | null>(() =>
    loadFamilyGuardian(),
  );
  const [guardianNameInput, setGuardianNameInput] = useState(
    () => loadFamilyGuardian()?.name || '',
  );
  const [guardianPhoneInput, setGuardianPhoneInput] = useState(
    () => loadFamilyGuardian()?.phone.replace(/^91/, '') || '',
  );
  const [guardianNotice, setGuardianNotice] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cachedAudioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const token = await user.getIdToken();
          const cloudGuardian = await fetchGuardianFromCloud(token);
          if (cloudGuardian) {
            setGuardian(cloudGuardian);
            setGuardianNameInput(cloudGuardian.name);
            setGuardianPhoneInput(cloudGuardian.phone.replace(/^91/, ''));
          }
        } catch {
          // keep local guardian if offline
        }
      }
    });
    return () => unsub();
  }, []);

  const playbook = useMemo(
    () => getRecoveryPlaybook(result.category),
    [result.category],
  );
  const complaintDraft = useMemo(
    () => buildCybercrimeComplaintDraft(result),
    [result],
  );

  useEffect(() => {
    setActivePanel('none');
    setCardPreviewUrl(null);
    setShareFeedback(null);
    setComplaintCopied(false);
    setGuardianNotice(null);
    setSpeechNotice(null);
    setAudioState('idle');

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (cachedAudioUrlRef.current) {
      URL.revokeObjectURL(cachedAudioUrlRef.current);
      cachedAudioUrlRef.current = null;
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (cachedAudioUrlRef.current) {
        URL.revokeObjectURL(cachedAudioUrlRef.current);
        cachedAudioUrlRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result]);

  const verdictTheme =
    result.verdict === 'SCAM'
      ? {
          container: 'bg-red-50 border-red-300',
          headerBg: 'bg-red-700 text-white',
          icon: ShieldAlert,
          titleEn: 'DANGER — SCAM',
          titleMl: 'അപകടം — ഇത് തട്ടിപ്പാണ്!',
        }
      : result.verdict === 'SUSPICIOUS'
        ? {
            container: 'bg-amber-50 border-amber-300',
            headerBg: 'bg-amber-700 text-white',
            icon: AlertTriangle,
            titleEn: 'SUSPICIOUS',
            titleMl: 'ജാഗ്രത — സംശയാസ്പദമാണ്',
          }
        : {
            container: 'bg-emerald-50 border-emerald-300',
            headerBg: 'bg-emerald-700 text-white',
            icon: CheckCircle2,
            titleEn: 'LIKELY SAFE',
            titleMl: 'സുരക്ഷിതമാണെന്ന് തോന്നുന്നു',
          };

  const VerdictIcon = verdictTheme.icon;
  const shouldReduceMotion = useReducedMotion();
  const isHighRiskScam = result.verdict === 'SCAM' || result.riskScore >= 75;
  const isThreat = result.verdict !== 'SAFE';

  const stopAudioPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAudioState('idle');
  };

  const playAudioUrl = async (objectUrl: string) => {
    const audio = new Audio(objectUrl);
    audioRef.current = audio;
    audio.onended = () => setAudioState('idle');
    audio.onerror = () => {
      setAudioState('idle');
      setSpeechNotice('Could not play audio on this device.');
    };
    setAudioState('playing');
    await audio.play();
  };

  const handleListenMalayalam = async () => {
    setSpeechNotice(null);

    if (audioState === 'playing') {
      stopAudioPlayback();
      return;
    }
    if (audioState === 'loading') {
      return;
    }

    if (cachedAudioUrlRef.current) {
      try {
        await playAudioUrl(cachedAudioUrlRef.current);
        return;
      } catch {
        setAudioState('idle');
      }
    }

    const spokenText = `${verdictTheme.titleMl} ${result.malayalamExplanation}`;
    setAudioState('loading');

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: spokenText }),
      });

      if (!res.ok) {
        throw new Error('TTS service unavailable');
      }

      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (!data.audioBase64) {
        throw new Error('Empty audio payload');
      }

      const byteChars = atob(data.audioBase64);
      const byteNums = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNums[i] = byteChars.charCodeAt(i);
      }
      const blob = new Blob([byteNums], { type: data.mimeType || 'audio/wav' });
      const objectUrl = URL.createObjectURL(blob);
      cachedAudioUrlRef.current = objectUrl;
      await playAudioUrl(objectUrl);
    } catch {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(spokenText);
        const voices = window.speechSynthesis.getVoices();
        const mlVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ml'));
        if (mlVoice) {
          utterance.voice = mlVoice;
          utterance.lang = mlVoice.lang;
          utterance.rate = 0.92;
          utterance.onend = () => setAudioState('idle');
          utterance.onerror = () => {
            setAudioState('idle');
            setSpeechNotice('Malayalam voice could not be played right now.');
          };
          setAudioState('playing');
          window.speechSynthesis.speak(utterance);
          return;
        }
      }
      setAudioState('idle');
      setSpeechNotice('Could not load Malayalam voice. Please try again.');
    }
  };

  const ensureWarningCardUrl = () => {
    if (cardPreviewUrl) return cardPreviewUrl;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://suraksha-ai.in';
    const dataUrl = generateWarningCardDataUrl(result, origin);
    if (dataUrl) setCardPreviewUrl(dataUrl);
    return dataUrl;
  };

  const handleDownloadCard = () => {
    const dataUrl = ensureWarningCardUrl();
    if (!dataUrl) return;
    setActivePanel('card');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `suraksha-ai-warning-${result.verdict.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const openWhatsAppWithText = async (text: string, targetPhone?: string) => {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        setShareFeedback(
          targetPhone ? 'Family alert copied for WhatsApp.' : 'Warning copied for WhatsApp.',
        );
      } catch {
        setShareFeedback('Opening WhatsApp...');
      }
    }

    const base = targetPhone
      ? `https://wa.me/${encodeURIComponent(targetPhone)}`
      : 'https://wa.me/';
    const waUrl = `${base}?text=${encodeURIComponent(text)}`;
    const anchor = document.createElement('a');
    anchor.href = waUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handlePrimaryWhatsApp = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://suraksha-ai.in';
    if (guardian) {
      const alertText = buildGuardianAlertText(guardian.name, result, origin);
      await openWhatsAppWithText(alertText, guardian.phone);
      return;
    }
    const shareText = buildWhatsAppShareText(result, origin);
    ensureWarningCardUrl();
    await openWhatsAppWithText(shareText);
  };

  const handleCopyComplaint = async () => {
    if (!navigator.clipboard?.writeText) {
      setShareFeedback('Long-press the summary box to copy.');
      return;
    }
    try {
      await navigator.clipboard.writeText(complaintDraft);
      setComplaintCopied(true);
      setShareFeedback('Complaint summary copied. Paste it at cybercrime.gov.in.');
      setTimeout(() => setComplaintCopied(false), 2500);
    } catch {
      setShareFeedback('Select the summary text and copy it manually.');
    }
  };

  const handleSaveGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardianNotice(null);
    const cleanName = guardianNameInput.trim();
    const normalizedPhone = normalizeIndianPhone(guardianPhoneInput);

    if (cleanName.length < 2) {
      setGuardianNotice('Enter a family member name (e.g. Son, Daughter, Arun).');
      return;
    }
    if (!normalizedPhone) {
      setGuardianNotice('Enter a valid 10-digit WhatsApp mobile number.');
      return;
    }

    const nextGuardian: FamilyGuardian = {
      name: cleanName.slice(0, 40),
      phone: normalizedPhone,
    };
    saveFamilyGuardian(nextGuardian);
    setGuardian(nextGuardian);

    try {
      const token = await getOptionalIdToken();
      if (token) {
        await saveGuardianToCloud(token, nextGuardian);
        setGuardianNotice(`Saved ${nextGuardian.name} locally and backed up to your Google account.`);
        return;
      }
    } catch {
      // fall through to local save notice
    }
    setGuardianNotice(`Saved ${nextGuardian.name}. Tap "Alert ${nextGuardian.name}" anytime.`);
  };

  const handleRemoveGuardian = async () => {
    saveFamilyGuardian(null);
    setGuardian(null);
    setGuardianNameInput('');
    setGuardianPhoneInput('');
    try {
      const token = await getOptionalIdToken();
      if (token) {
        await saveGuardianToCloud(token, null);
      }
    } catch {
      // ignore cloud cleanup errors when offline
    }
    setGuardianNotice('Removed saved family contact.');
  };

  const handleCloudSignIn = async () => {
    setGuardianNotice(null);
    try {
      const cred = await signInWithGoogle();
      const token = await cred.user.getIdToken();
      if (guardian) {
        await saveGuardianToCloud(token, guardian);
        setGuardianNotice(`Synced ${guardian.name} to ${cred.user.email || 'your account'}.`);
      } else {
        const restored = await fetchGuardianFromCloud(token);
        if (restored) {
          setGuardian(restored);
          setGuardianNameInput(restored.name);
          setGuardianPhoneInput(restored.phone.replace(/^91/, ''));
          setGuardianNotice(`Restored ${restored.name} from your Google backup.`);
        } else {
          setGuardianNotice('Signed in. Save a family contact above to back it up across devices.');
        }
      }
    } catch {
      setGuardianNotice('Could not complete Google sign-in right now.');
    }
  };

  const togglePanel = (panel: ActivePanel) => {
    if (panel === 'card' && activePanel !== 'card') {
      ensureWarningCardUrl();
    }
    setActivePanel((prev) => (prev === panel ? 'none' : panel));
  };

  const drawerToggleClass = (active: boolean, highlight?: 'danger') =>
    `inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? highlight === 'danger'
          ? 'bg-red-700 border-red-700 text-white'
          : 'bg-slate-900 border-slate-900 text-white'
        : highlight === 'danger'
          ? 'bg-red-50 border-red-300 text-red-900 hover:bg-red-100'
          : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100'
    }`;

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      aria-live="polite"
      className={`rounded-3xl border-2 overflow-hidden ${verdictTheme.container}`}
    >
      {/* 1. Clear Verdict Header */}
      <div
        className={`px-6 py-5 flex flex-wrap items-center justify-between gap-4 ${verdictTheme.headerBg}`}
      >
        <div className="flex items-center gap-4">
          <div className="relative flex items-center justify-center shrink-0">
            {isHighRiskScam && !shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                className="absolute inset-0 rounded-2xl bg-white/35"
                animate={{ scale: [1, 1.32, 1], opacity: [0.65, 0, 0.65] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
            <motion.div
              animate={
                isHighRiskScam && !shouldReduceMotion
                  ? { scale: [1, 1.06, 1] }
                  : undefined
              }
              transition={
                isHighRiskScam && !shouldReduceMotion
                  ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
                  : undefined
              }
              className="relative w-12 h-12 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center"
            >
              <VerdictIcon className="w-7 h-7 shrink-0" aria-hidden="true" />
            </motion.div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-extrabold leading-tight">
              {verdictTheme.titleMl}
            </p>
            <p className="text-sm font-semibold opacity-95">
              {verdictTheme.titleEn} · {result.category}
            </p>
          </div>
        </div>

        <motion.div
          animate={
            isHighRiskScam && !shouldReduceMotion
              ? { scale: [1, 1.04, 1], opacity: [1, 0.9, 1] }
              : undefined
          }
          transition={
            isHighRiskScam && !shouldReduceMotion
              ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
              : undefined
          }
          className="px-4 py-2 rounded-xl bg-black/15 border border-white/25 text-right"
        >
          <p className="text-xs font-semibold uppercase tracking-wider opacity-90">
            Risk
          </p>
          <p className="text-2xl font-extrabold tabular-nums">
            {result.riskScore}/100
          </p>
        </motion.div>
      </div>

      {/* 2. Calm Core View: Malayalam Guidance + Listen + 3 Primary Actions */}
      <div className="p-6 sm:p-8 space-y-6 bg-white">
        {result.isOfflineFallback && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>Checked offline using instant Kerala scam rules.</span>
            </div>
            {onRetryWithAi && (
              <button
                type="button"
                onClick={onRetryWithAi}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry with AI</span>
              </button>
            )}
          </div>
        )}

        <div className="space-y-4">
          <p className="text-[20px] sm:text-[22px] leading-relaxed font-semibold text-slate-950">
            {result.malayalamExplanation}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleListenMalayalam}
              disabled={audioState === 'loading'}
              className="inline-flex items-center gap-2.5 min-h-[48px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-75 text-white text-base font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {audioState === 'loading' ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>തയ്യാറാക്കുന്നു...</span>
                </>
              ) : audioState === 'playing' ? (
                <>
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>നിർത്തുക (Stop)</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-5 h-5" aria-hidden="true" />
                  <span>കേൾക്കുക (Listen in Malayalam)</span>
                </>
              )}
            </button>

            {speechNotice && (
              <p className="text-sm text-amber-800 font-medium">{speechNotice}</p>
            )}
          </div>
        </div>

        {/* Emergency & Family Share Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <a
            href="tel:1930"
            className="inline-flex items-center justify-center gap-2 min-h-[50px] px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-base font-bold transition-colors text-center whitespace-nowrap"
          >
            <PhoneCall className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Call 1930</span>
          </a>

          <button
            type="button"
            onClick={handlePrimaryWhatsApp}
            className="inline-flex items-center justify-center gap-2 min-h-[50px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-base font-bold transition-colors text-center cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {guardian ? `Alert ${guardian.name}` : 'Share on WhatsApp'}
            </span>
          </button>

          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-[50px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-base font-bold transition-colors text-center whitespace-nowrap"
          >
            <span>cybercrime.gov.in</span>
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>
        </div>

        {/* 3. Progressive Disclosure Action Toolbar (Hidden cleanly until tapped) */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {isThreat && (
              <button
                type="button"
                onClick={() => togglePanel('recovery')}
                aria-expanded={activePanel === 'recovery'}
                className={drawerToggleClass(activePanel === 'recovery', 'danger')}
              >
                <LifeBuoy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Already Clicked or Paid?</span>
              </button>
            )}

            {isThreat && (
              <button
                type="button"
                onClick={() => togglePanel('complaint')}
                aria-expanded={activePanel === 'complaint'}
                className={drawerToggleClass(activePanel === 'complaint')}
              >
                <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Complaint Draft</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => togglePanel('guardian')}
              aria-expanded={activePanel === 'guardian'}
              className={drawerToggleClass(activePanel === 'guardian')}
            >
              <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{guardian ? `Guardian: ${guardian.name}` : 'Family Guardian'}</span>
            </button>

            <button
              type="button"
              onClick={() => togglePanel('details')}
              aria-expanded={activePanel === 'details'}
              className={drawerToggleClass(activePanel === 'details')}
            >
              <span>Red Flags &amp; English</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  activePanel === 'details' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => togglePanel('card')}
              aria-expanded={activePanel === 'card'}
              className={drawerToggleClass(activePanel === 'card')}
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Warning Card</span>
            </button>
          </div>

          {shareFeedback && (
            <p className="text-sm font-semibold text-teal-800">{shareFeedback}</p>
          )}
        </div>

        {/* Drawer A: Emergency Recovery Steps + Official Kerala Contact Check */}
        <AnimatePresence initial={false}>
          {activePanel === 'recovery' && (
            <motion.div
              key="panel-recovery"
              initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pt-4 border-t border-slate-200 space-y-5"
            >
              <div>
                <h3 className="text-lg font-extrabold text-red-900">
                  {playbook.titleMl}
                </h3>
                <p className="text-sm font-medium text-slate-600">
                  {playbook.titleEn}
                </p>
              </div>

              <ol className="space-y-3.5">
                {playbook.steps.map((step, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-red-100 text-red-900 text-sm font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                      {index + 1}
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-base font-bold text-slate-950">{step.ml}</p>
                      <p className="text-sm text-slate-700">{step.en}</p>
                    </div>
                  </li>
                ))}
              </ol>

              {/* Official Kerala Verification Comparison */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-teal-50/70 rounded-2xl p-4">
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-teal-900">
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Official Contact: {playbook.officialOrg}</span>
                  </div>
                  <p className="text-sm text-slate-800">{playbook.officialNoteMl}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {playbook.officialPhone && (
                    <a
                      href={`tel:${playbook.officialPhone}`}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold whitespace-nowrap"
                    >
                      <PhoneCall className="w-4 h-4" aria-hidden="true" />
                      <span>Call {playbook.officialPhone}</span>
                    </a>
                  )}
                  <a
                    href={playbook.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-teal-700 bg-white hover:bg-teal-50 text-teal-900 text-sm font-bold whitespace-nowrap"
                  >
                    <span>{playbook.officialUrlLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Drawer B: Copy-Ready 1930 / cybercrime.gov.in Complaint Draft */}
        <AnimatePresence initial={false}>
          {activePanel === 'complaint' && (
            <motion.div
              key="panel-complaint"
              initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pt-4 border-t border-slate-200 space-y-4"
            >
              <div>
                <h3 className="text-lg font-extrabold text-slate-950">
                  Ready-to-Paste Complaint Summary (പരാതിക്കുള്ള വിവരങ്ങൾ)
                </h3>
                <p className="text-sm text-slate-600">
                  Copy this summary and paste it while reporting on cybercrime.gov.in.
                </p>
              </div>

              <pre className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-900 whitespace-pre-wrap font-sans leading-relaxed">
                {complaintDraft}
              </pre>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopyComplaint}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer whitespace-nowrap"
                >
                  {complaintCopied ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Copy Complaint Text</span>
                    </>
                  )}
                </button>

                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-bold whitespace-nowrap"
                >
                  <span>Open cybercrime.gov.in</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Drawer C: One-Tap Family Guardian Setup & Direct WhatsApp Alert */}
        <AnimatePresence initial={false}>
          {activePanel === 'guardian' && (
            <motion.div
              key="panel-guardian"
              initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pt-4 border-t border-slate-200 space-y-4"
            >
              <div>
                <h3 className="text-lg font-extrabold text-slate-950">
                  Trusted Family Guardian (കുടുംബാംഗത്തിന് മുന്നറിയിപ്പ്)
                </h3>
                <p className="text-sm text-slate-600">
                  Saved only on this phone so elders can alert a family member on WhatsApp in one tap.
                </p>
              </div>

              <form onSubmit={handleSaveGuardian} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="guardian-name" className="block text-xs font-bold text-slate-700 mb-1">
                    Family Member Name
                  </label>
                  <input
                    id="guardian-name"
                    type="text"
                    value={guardianNameInput}
                    onChange={(e) => setGuardianNameInput(e.target.value)}
                    placeholder="e.g. Son / Daughter"
                    maxLength={40}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-950 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="guardian-phone" className="block text-xs font-bold text-slate-700 mb-1">
                    WhatsApp Number (10 digits)
                  </label>
                  <input
                    id="guardian-phone"
                    type="tel"
                    inputMode="numeric"
                    value={guardianPhoneInput}
                    onChange={(e) => setGuardianPhoneInput(e.target.value)}
                    placeholder="9847012345"
                    maxLength={15}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-950 tabular-nums focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="submit"
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold cursor-pointer whitespace-nowrap"
                  >
                    {guardian ? 'Update' : 'Save Contact'}
                  </button>
                  {guardian && (
                    <button
                      type="button"
                      onClick={handleRemoveGuardian}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </form>

              {guardianNotice && (
                <p className="text-sm font-semibold text-teal-800">{guardianNotice}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {guardian && (
                    <button
                      type="button"
                      onClick={() => {
                        const origin =
                          typeof window !== 'undefined'
                            ? window.location.origin
                            : 'https://suraksha-ai.in';
                        openWhatsAppWithText(
                          buildGuardianAlertText(guardian.name, result, origin),
                          guardian.phone,
                        );
                      }}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Share2 className="w-4 h-4" aria-hidden="true" />
                      <span>Send Alert to {guardian.name}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const origin =
                        typeof window !== 'undefined'
                          ? window.location.origin
                          : 'https://suraksha-ai.in';
                      openWhatsAppWithText(buildWhatsAppShareText(result, origin));
                    }}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>Share in Any WhatsApp Group</span>
                  </button>
                </div>

                {authUser ? (
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                    <Cloud className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                    <span className="truncate max-w-[180px]">
                      Backed up ({authUser.email})
                    </span>
                    <button
                      type="button"
                      onClick={() => logOut()}
                      className="text-teal-800 hover:underline cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleCloudSignIn}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Cloud className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    <span>Backup with Google Sign-In</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Drawer D: Red Flags & English Summary */}
        <AnimatePresence initial={false}>
          {activePanel === 'details' && (
            <motion.div
              key="panel-details"
              initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4 pt-4 border-t border-slate-200"
            >
              <p className="text-base text-slate-800 leading-relaxed">
                {result.englishSummary}
              </p>

              <p className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-base text-slate-900 leading-relaxed break-words">
                {renderHighlightedText(result.maskedText, result.redFlags)}
              </p>

              {result.redFlags.length > 0 && (
                <p className="text-sm text-slate-700">
                  <span className="font-bold text-red-800">Red Flags:</span>{' '}
                  {result.redFlags.join(' · ')}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Drawer E: Warning Card Image */}
        <AnimatePresence initial={false}>
          {activePanel === 'card' && cardPreviewUrl && (
            <motion.div
              key="panel-card"
              initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pt-4 border-t border-slate-200 space-y-3"
            >
              <img
                src={cardPreviewUrl}
                alt="Suraksha AI shareable scam warning card"
                className="w-full max-w-sm rounded-xl border border-slate-300"
              />
              <div>
                <button
                  type="button"
                  onClick={handleDownloadCard}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Download PNG</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
};
