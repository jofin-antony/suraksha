import { maskPII } from './piiMasker.ts';
import type { AnalysisResponse, ScamCategory, VerdictType } from '../types/scam.ts';

export interface InstantCheckFlag {
  id: string;
  label: string;
  labelMl: string;
  severity: 'danger' | 'warning';
  matchedPhrase: string;
}

export interface InstantPreCheckResult {
  hasCriticalThreat: boolean;
  instantScore: number;
  flags: InstantCheckFlag[];
  matchedPhrases: string[];
}

interface PatternRule {
  id: string;
  category: ScamCategory;
  regex: RegExp;
  label: string;
  labelMl: string;
  severity: 'danger' | 'warning';
  weight: number;
}

const PRECHECK_RULES: PatternRule[] = [
  {
    id: 'apk-file',
    category: 'Fake Challan / APK',
    regex: /\b[\w.-]+\.apk\b|\binstall\s+apk\b|\.apk\b/gi,
    label: 'Dangerous .apk app file link',
    labelMl: 'അപകടകരമായ .apk ഫയൽ ലിങ്ക് (ഫോൺ ഹാക്ക് ചെയ്യാൻ സാധ്യത)',
    severity: 'danger',
    weight: 50,
  },
  {
    id: 'remote-screen-share',
    category: 'KSEB / Utility',
    regex: /\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|remote\s*support\s*app)\b/gi,
    label: 'Remote screen-sharing app request',
    labelMl: 'AnyDesk / TeamViewer പോലുള്ള സ്ക്രീൻ-ഷെയർ ആപ്പ് ഇൻസ്റ്റാൾ ചെയ്യാൻ ആവശ്യപ്പെടുന്നു',
    severity: 'danger',
    weight: 48,
  },
  {
    id: 'short-url',
    category: 'Courier / KYC',
    regex: /\b(?:https?:\/\/)?(?:bit\.ly|tinyurl\.com|t\.ly|cutt\.ly|rb\.gy|shorturl\.at|is\.gd|ow\.ly)\/\S*/gi,
    label: 'Shortened or disguised web link',
    labelMl: 'മറച്ചുവെച്ച ചെറിയ ലിങ്ക് (Shortened URL)',
    severity: 'warning',
    weight: 28,
  },
  {
    id: 'lookalike-domain',
    category: 'Courier / KYC',
    regex: /\bhttps?:\/\/(?:[\w-]+\.)?(?:kseb|mparivahan|parivahan|echallan|vahan|sbi|federalbank|canarabank|indiapost|trai|cbi)[-\w]*(?:\.xyz|\.top|\.click|\.online|\.site|\.info|\.vip|\.club|\.com)\S*/gi,
    label: 'Suspicious lookalike domain pretending to be official',
    labelMl: 'ഔദ്യോഗിക സ്ഥാപനങ്ങളുടെ പേരിലുള്ള വ്യാജ വെബ്സൈറ്റ് ലിങ്ക്',
    severity: 'danger',
    weight: 44,
  },
  {
    id: 'digital-arrest',
    category: 'Digital Arrest',
    regex: /\b(?:digital\s*arrest|arrest\s*warrant|cbi\s*(?:officer|call|investigation)|trai\s*(?:block|disconnect)|narcotics|money\s*laundering|fedex\s*(?:parcel|customs)|skype\s*verification|police\s*clearance\s*fee|അറസ്റ്റ്|ഡിജിറ്റൽ\s*അറസ്റ്റ്|സിബിഐ)\b/gi,
    label: 'Fake Police / CBI / Digital Arrest intimidation',
    labelMl: 'വ്യാജ പോലീസ് / സിബിഐ / ഡിജിറ്റൽ അറസ്റ്റ് ഭീഷണി',
    severity: 'danger',
    weight: 46,
  },
  {
    id: 'kseb-threat',
    category: 'KSEB / Utility',
    regex: /\b(?:kseb|electricity\s*(?:power|bill)|power\s*(?:will\s*be\s*)?cut|disconnect(?:ed|ion)?\s*(?:tonight|today)|9\s*[:.]\s*30\s*pm|current\s*cut|bill\s*update\s*cheyyuka|വൈദ്യുതി\s*ബന്ധം\s*വിച്ഛേദിക്കും|കെഎസ്ഇബി)\b/gi,
    label: 'Urgent KSEB disconnection threat',
    labelMl: 'രാത്രി കറന്റ് കട്ട് ചെയ്യുമെന്ന് വ്യാജ KSEB ഭീഷണി',
    severity: 'danger',
    weight: 42,
  },
  {
    id: 'upi-pin-trap',
    category: 'UPI Fraud',
    regex: /\b(?:enter\s*(?:your\s*)?(?:upi\s*)?pin|receive\s*(?:money|cashback)|claim\s*(?:prize|reward|cashback)|upi\s*pin|scan\s*(?:qr\s*)?to\s*receive|gpay\s*reward|cashback\s*kittiyittund|pin\s*(?:enter|adikkuka)|otp\s*(?:parayuka|share)|യുപിഐ\s*പിൻ|ക്യാഷ്ബാക്ക്)\b/gi,
    label: 'UPI PIN / Cashback trap (you never enter PIN to receive money)',
    labelMl: 'പണം ലഭിക്കാൻ ഒരിക്കലും UPI PIN നൽകേണ്ടതില്ല — ഇത് തട്ടിപ്പാണ്',
    severity: 'danger',
    weight: 44,
  },
  {
    id: 'challan-impersonation',
    category: 'Fake Challan / APK',
    regex: /\b(?:e-?challan|challan|mparivahan|parivahan|traffic\s*fine|rto\s*(?:fine|notice)|ചലാൻ|വാഹന\s*പിഴ)\b/gi,
    label: 'Traffic e-Challan / mParivahan lure',
    labelMl: 'വ്യാജ ട്രാഫിക് ചലാൻ / mParivahan സന്ദേശം',
    severity: 'warning',
    weight: 28,
  },
  {
    id: 'job-kyc-lure',
    category: 'Job Scam',
    regex: /\b(?:work\s*from\s*home|veetil\s*irunnu|daily\s*(?:income|salary|earn)|youtube\s*like\s*task|telegram\s*(?:task|job)|ജോലി\s*വാഗ്ദാനം)\b/gi,
    label: 'Fake Work-From-Home / Telegram task offer',
    labelMl: 'വ്യാജ വർക്ക്-ഫ്രം-ഹോം / ടെലഗ്രാം ജോലി തട്ടിപ്പ്',
    severity: 'warning',
    weight: 30,
  },
  {
    id: 'kyc-block-pressure',
    category: 'Courier / KYC',
    regex: /\b(?:kyc\s*(?:update|blocked|suspended|expired)|account\s*(?:blocked|suspended|frozen)|pan\s*card\s*update|aadhaar\s*(?:block|update)|കെവൈസി)\b/gi,
    label: 'Urgent bank KYC / account suspension pressure',
    labelMl: 'അക്കൗണ്ട് ബ്ലോക്ക് ആകുമെന്ന വ്യാജ KYC ഭീഷണി',
    severity: 'warning',
    weight: 32,
  },
];

export function runInstantPreCheck(message: string): InstantPreCheckResult {
  const trimmed = (message ?? '').trim();
  if (!trimmed) {
    return {
      hasCriticalThreat: false,
      instantScore: 0,
      flags: [],
      matchedPhrases: [],
    };
  }

  const flags: InstantCheckFlag[] = [];
  const matchedPhrases = new Set<string>();
  let score = 0;

  for (const rule of PRECHECK_RULES) {
    const matches = trimmed.match(rule.regex);
    if (matches && matches.length > 0) {
      const phrase = matches[0].trim();
      matchedPhrases.add(phrase);
      flags.push({
        id: rule.id,
        label: rule.label,
        labelMl: rule.labelMl,
        severity: rule.severity,
        matchedPhrase: phrase,
      });
      score += rule.weight;
    }
  }

  const boundedScore = Math.min(98, score);
  const hasCriticalThreat = flags.some((f) => f.severity === 'danger') || boundedScore >= 60;

  return {
    hasCriticalThreat,
    instantScore: boundedScore,
    flags,
    matchedPhrases: Array.from(matchedPhrases),
  };
}

export function buildOfflineAnalysisResult(
  rawMessage: string,
  sourceType: 'text' | 'ocr' | 'voice' = 'text',
): AnalysisResponse {
  const pre = runInstantPreCheck(rawMessage);
  const pii = maskPII(rawMessage);

  // Pick highest-weight matching rule category
  let bestCategory: ScamCategory = 'Safe';
  let bestWeight = 0;
  for (const flag of pre.flags) {
    const rule = PRECHECK_RULES.find((r) => r.id === flag.id);
    if (rule && rule.weight > bestWeight) {
      bestWeight = rule.weight;
      bestCategory = rule.category;
    }
  }

  const verdict: VerdictType =
    pre.hasCriticalThreat || pre.instantScore >= 65
      ? 'SCAM'
      : pre.instantScore >= 25
        ? 'SUSPICIOUS'
        : 'SAFE';

  const hasMalayalamScript = /[\u0D00-\u0D7F]/.test(rawMessage);
  const languageTag = hasMalayalamScript ? 'Malayalam' : 'English';

  let malayalamExplanation =
    'ഇപ്പോൾ ഇന്റർനെറ്റ്/AI ലഭ്യമല്ലാത്തതിനാൽ പ്രാഥമിക പരിശോധനയാണ് നടത്തിയത്. വ്യക്തമായ തട്ടിപ്പ് ലക്ഷണങ്ങൾ കണ്ടില്ലെങ്കിലും അപരിചിത നമ്പറുകളിൽ നിന്ന് പണം അയക്കുന്നതിന് മുൻപ് ഔദ്യോഗിക നമ്പറിൽ വിളിച്ചുറപ്പാക്കുക.';
  let englishSummary =
    'Checked offline using local scam rules. No obvious scam pattern matched, though you should verify unknown requests through official numbers.';

  if (verdict === 'SCAM') {
    const primaryMl = pre.flags[0]?.labelMl || 'ഇതിൽ തട്ടിപ്പിന്റെ വ്യക്തമായ ലക്ഷണങ്ങളുണ്ട്.';
    malayalamExplanation = `ഇതൊരു തട്ടിപ്പ് സന്ദേശമാകാൻ സാധ്യത വളരെ കൂടുതലാണ് — ഒട്ടും പേടിക്കേണ്ടതില്ല. ${primaryMl}. ഇതിലെ ലിങ്കുകളിൽ ക്ലിക്ക് ചെയ്യുകയോ പണമോ OTP-യോ നൽകുകയോ ചെയ്യരുത്.`;
    englishSummary = `High-risk scam patterns detected locally (${pre.flags.map((f) => f.label).join('; ')}). Do not click links, install apps, or send money.`;
  } else if (verdict === 'SUSPICIOUS') {
    const primaryMl = pre.flags[0]?.labelMl || 'സംശയാസ്പദമായ കാര്യങ്ങൾ സന്ദേശത്തിലുണ്ട്.';
    malayalamExplanation = `ഈ സന്ദേശം സംശയാസ്പദമാണ്. ${primaryMl}. തിടുക്കപ്പെട്ട് മറുപടി നൽകാതെ ഔദ്യോഗിക നമ്പറിലോ കുടുംബാംഗങ്ങളോടോ ചോദിച്ചുറപ്പാക്കുക.`;
    englishSummary = `Suspicious patterns spotted locally (${pre.flags.map((f) => f.label).join('; ')}). Verify through official channels before acting.`;
  }

  return {
    id: null,
    verdict,
    riskScore: pre.instantScore,
    category: verdict === 'SAFE' ? 'Safe' : bestCategory,
    languageTag,
    redFlags: pre.matchedPhrases,
    malayalamExplanation,
    englishSummary,
    maskedText: pii.maskedText,
    piiMaskedCount: pii.maskedCount,
    piiTypesDetected: pii.detectedTypes,
    instantPreCheck: pre,
    sourceType,
    savedToDataset: false,
    isOfflineFallback: true,
  };
}
