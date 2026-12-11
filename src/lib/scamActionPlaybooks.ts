import type { AnalysisResponse, ScamCategory } from '../types/scam.ts';

export interface RecoveryPlaybook {
  titleMl: string;
  titleEn: string;
  steps: { ml: string; en: string }[];
  officialOrg: string;
  officialPhone?: string;
  officialUrlLabel: string;
  officialUrl: string;
  officialNoteMl: string;
}

export interface FamilyGuardian {
  name: string;
  phone: string; // digits with country code, e.g. 919847012345
}

const GUARDIAN_STORAGE_KEY = 'suraksha_family_guardian_v1';

export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return digits;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function loadFamilyGuardian(): FamilyGuardian | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GUARDIAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FamilyGuardian>;
    if (
      typeof parsed.name === 'string' &&
      parsed.name.trim().length > 0 &&
      typeof parsed.phone === 'string' &&
      parsed.phone.trim().length >= 10
    ) {
      return { name: parsed.name.trim().slice(0, 40), phone: parsed.phone.trim() };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveFamilyGuardian(guardian: FamilyGuardian | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!guardian) {
      window.localStorage.removeItem(GUARDIAN_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(GUARDIAN_STORAGE_KEY, JSON.stringify(guardian));
  } catch {
    // ignore storage quota or privacy mode errors
  }
}

export async function fetchGuardianFromCloud(
  token: string,
): Promise<FamilyGuardian | null> {
  const res = await fetch('/api/guardian', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { guardian?: FamilyGuardian | null };
  if (data.guardian?.name && data.guardian?.phone) {
    saveFamilyGuardian(data.guardian);
    return data.guardian;
  }
  return null;
}

export async function saveGuardianToCloud(
  token: string,
  guardian: FamilyGuardian | null,
): Promise<void> {
  await fetch('/api/guardian', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(guardian ? { name: guardian.name, phone: guardian.phone } : {}),
  });
}

const PLAYBOOKS: Record<ScamCategory, RecoveryPlaybook> = {
  'Fake Challan / APK': {
    titleMl: 'APK ഫയൽ ഇൻസ്റ്റാൾ ചെയ്തെങ്കിൽ ഉടൻ ചെയ്യേണ്ടത്',
    titleEn: 'If you opened the link or installed an .apk file',
    steps: [
      {
        ml: 'ഉടൻ തന്നെ മൊബൈൽ ഡാറ്റയും Wi-Fi-യും ഓഫ് ചെയ്യുക (അല്ലെങ്കിൽ Airplane Mode ഓൺ ആക്കുക).',
        en: 'Turn off Mobile Data and Wi-Fi (or switch on Airplane Mode) immediately to block remote access.',
      },
      {
        ml: 'Settings → Apps-ൽ പോയി സംശയാസ്പദമായ mParivahan / Vahan / Bank APK ആപ്പ് ഉടൻ Uninstall ചെയ്യുക.',
        en: 'Go to Settings → Apps and uninstall the unknown .apk app immediately.',
      },
      {
        ml: 'മറ്റൊരു സുരക്ഷിത ഫോണിൽ നിന്ന് നിങ്ങളുടെ ബാങ്ക്/UPI പിൻ മാറ്റുക. പണം പോയെങ്കിൽ ഉടൻ 1930 വിളിക്കുക.',
        en: 'Change banking/UPI PINs from a different safe phone and call 1930 right away if money was debited.',
      },
    ],
    officialOrg: 'Parivahan / Kerala MVD',
    officialPhone: '1930',
    officialUrlLabel: 'echallan.parivahan.gov.in',
    officialUrl: 'https://echallan.parivahan.gov.in',
    officialNoteMl: 'മോട്ടോർ വാഹന വകുപ്പ് ഒരിക്കലും WhatsApp വഴി .apk ഫയലുകൾ അയക്കില്ല.',
  },
  'Digital Arrest': {
    titleMl: 'വീഡിയോ കോളിൽ ഭീഷണിപ്പെടുത്തിയെങ്കിൽ ഉടൻ ചെയ്യേണ്ടത്',
    titleEn: 'If you answered a "Digital Arrest" call or shared details',
    steps: [
      {
        ml: 'ഉടൻ തന്നെ ആ വീഡിയോ കോൾ കട്ട് ചെയ്യുക — പോലീസോ CBI-യോ വീഡിയോ കോളിൽ ആരെയും അറസ്റ്റ് ചെയ്യില്ല.',
        en: 'Disconnect the video call immediately — Police, CBI, or TRAI never arrest anyone on video call.',
      },
      {
        ml: 'ആധാർ, പാൻ, ബാങ്ക് അക്കൗണ്ട് വിവരങ്ങളോ OTP-യോ "വെരിഫിക്കേഷൻ ഫീ"യോ നൽകരുത്.',
        en: 'Do not share Aadhaar/PAN details or transfer money for "verification".',
      },
      {
        ml: 'പണം അയച്ചിട്ടുണ്ടെങ്കിൽ 1 മണിക്കൂറിനകം 1930 വിളിച്ച് ബാങ്ക് ട്രാൻസാക്ഷൻ ഫ്രീസ് ചെയ്യുക.',
        en: 'If you already transferred money, call 1930 within 1 hour to freeze the recipient account.',
      },
    ],
    officialOrg: 'National Cyber Crime Helpline / Police',
    officialPhone: '1930',
    officialUrlLabel: 'cybercrime.gov.in',
    officialUrl: 'https://cybercrime.gov.in',
    officialNoteMl: 'യഥാർത്ഥ അന്വേഷണ ഏജൻസികൾ WhatsApp/Skype വഴി പണമോ അറസ്റ്റോ ആവശ്യപ്പെടില്ല.',
  },
  'KSEB / Utility': {
    titleMl: 'KSEB / ബിൽ തട്ടിപ്പിൽ ക്ലിക്ക് ചെയ്തെങ്കിൽ ചെയ്യേണ്ടത്',
    titleEn: 'If you called the number or shared screen access',
    steps: [
      {
        ml: 'AnyDesk, TeamViewer, QuickSupport തുടങ്ങിയ സ്ക്രീൻ ഷെയറിംഗ് ആപ്പുകൾ ഇൻസ്റ്റാൾ ചെയ്തെങ്കിൽ ഉടൻ ഡിലീറ്റ് ചെയ്യുക.',
        en: 'If you installed AnyDesk, TeamViewer, or QuickSupport, uninstall it immediately.',
      },
      {
        ml: 'KSEB ഔദ്യോഗിക ഹെൽപ്പ്‌ലൈൻ 1912-ൽ വിളിച്ച് മാത്രം കറന്റ് ബിൽ നില പരിശോധിക്കുക.',
        en: 'Verify your real bill status only via official KSEB helpline 1912 or wss.kseb.in.',
      },
      {
        ml: 'OTP നൽകുകയോ പണം നഷ്ടപ്പെടുകയോ ചെയ്താൽ ഉടൻ 1930 വിളിക്കുകയും ബാങ്ക് കാർഡ്/UPI ബ്ലോക്ക് ചെയ്യുകയും ചെയ്യുക.',
        en: 'If you shared an OTP or lost money, call 1930 and block your card/UPI through your bank.',
      },
    ],
    officialOrg: 'KSEB Official Helpline',
    officialPhone: '1912',
    officialUrlLabel: 'wss.kseb.in',
    officialUrl: 'https://wss.kseb.in',
    officialNoteMl: 'KSEB രാത്രി 9 മണിക്ക് വൈദ്യുതി വിച്ഛേദിക്കുമെന്ന് വ്യക്തിഗത മൊബൈൽ നമ്പറുകളിൽ നിന്ന് സന്ദേശം അയക്കില്ല.',
  },
  'UPI Fraud': {
    titleMl: 'അബദ്ധത്തിൽ UPI PIN നൽകുകയോ QR സ്കാൻ ചെയ്യുകയോ ചെയ്തെങ്കിൽ',
    titleEn: 'If you entered your UPI PIN or scanned a QR code',
    steps: [
      {
        ml: 'ഉടൻ തന്നെ 1930-ൽ വിളിക്കുക — ആദ്യ 1 മണിക്കൂർ (Golden Hour) പണം തിരിച്ചുപിടിക്കാൻ നിർണായകമാണ്.',
        en: 'Call 1930 immediately — reporting within the first hour helps freeze the scammer account.',
      },
      {
        ml: 'നിങ്ങളുടെ ബാങ്കിന്റെ ഔദ്യോഗിക കസ്റ്റമർ കെയറിൽ വിളിച്ച് UPI / ഡെബിറ്റ് കാർഡ് താൽക്കാലികമായി ബ്ലോക്ക് ചെയ്യുക.',
        en: 'Call your bank’s official customer care to temporarily block UPI or card transactions.',
      },
      {
        ml: 'GPay/PhonePe-യിലെ Transaction ID (UTR നമ്പർ) സ്ക്രീൻഷോട്ട് എടുത്ത് cybercrime.gov.in-ൽ പരാതി നൽകുക.',
        en: 'Save the 12-digit UTR number screenshot and submit it at cybercrime.gov.in.',
      },
    ],
    officialOrg: 'Cyber Helpline & Official Bank Support',
    officialPhone: '1930',
    officialUrlLabel: 'cybercrime.gov.in',
    officialUrl: 'https://cybercrime.gov.in',
    officialNoteMl: 'പണം അക്കൗണ്ടിലേക്ക് വരാൻ ഒരിക്കലും UPI PIN നൽകുകയോ QR കോഡ് സ്കാൻ ചെയ്യുകയോ വേണ്ട.',
  },
  'Job Scam': {
    titleMl: 'ജോലി / ടാസ്ക് തട്ടിപ്പിൽ പണം അയച്ചെങ്കിൽ ചെയ്യേണ്ടത്',
    titleEn: 'If you paid a registration fee or task deposit',
    steps: [
      {
        ml: '"പണം തിരികെ കിട്ടാൻ കൂടുതൽ പണം അടയ്ക്കണം" എന്ന് പറഞ്ഞാലും ഇനി ഒരു രൂപയും അയക്കരുത്.',
        en: 'Stop sending money immediately — scammers demand more deposits to "unlock" stuck payouts.',
      },
      {
        ml: 'Telegram/WhatsApp ചാറ്റുകൾ, ബാങ്ക് അക്കൗണ്ട്/UPI വിവരങ്ങൾ, UTR നമ്പറുകൾ എന്നിവ സ്ക്രീൻഷോട്ട് എടുക്കുക.',
        en: 'Screenshot all chat messages, UPI IDs, and transaction UTR references before chats are deleted.',
      },
      {
        ml: 'ഉടൻ 1930 വിളിക്കുകയും cybercrime.gov.in-ൽ ഓൺലൈനായി പരാതി രജിസ്റ്റർ ചെയ്യുകയും ചെയ്യുക.',
        en: 'Call 1930 and file your evidence right away at cybercrime.gov.in.',
      },
    ],
    officialOrg: 'National Cyber Crime Reporting Portal',
    officialPhone: '1930',
    officialUrlLabel: 'cybercrime.gov.in',
    officialUrl: 'https://cybercrime.gov.in',
    officialNoteMl: 'യഥാർത്ഥ കമ്പനികൾ പാർട്ട്-ടൈം ജോലിക്ക് പ്രീ-പെയ്ഡ് ഡിപ്പോസിറ്റോ YouTube ലൈക്ക് ടാസ്കോ ആവശ്യപ്പെടില്ല.',
  },
  'Courier / KYC': {
    titleMl: 'KYC / കൊറിയർ ലിങ്കിൽ വിവരങ്ങൾ നൽകിയെങ്കിൽ ചെയ്യേണ്ടത്',
    titleEn: 'If you entered bank or card details on a KYC/courier link',
    steps: [
      {
        ml: 'കാർഡ് നമ്പറോ ഇന്റർനെറ്റ് ബാങ്കിംഗ് പാസ്‌വേഡോ നൽകിയെങ്കിൽ ഉടൻ ബാങ്ക് ആപ്പിലൂടെ കാർഡ് ബ്ലോക്ക് ചെയ്ത് പാസ്‌വേഡ് മാറ്റുക.',
        en: 'Immediately block your card and reset your net-banking password via your official bank app.',
      },
      {
        ml: 'പണം നഷ്ടപ്പെട്ടാൽ ഉടൻ 1930-ൽ വിളിക്കുക.',
        en: 'If any amount was debited, call 1930 immediately.',
      },
      {
        ml: 'SMS വഴി വരുന്ന KYC ലിങ്കുകൾക്ക് പകരം ബാങ്ക് ശാഖയിലോ ഔദ്യോഗിക ആപ്പിലോ മാത്രം KYC അപ്‌ഡേറ്റ് ചെയ്യുക.',
        en: 'Always update KYC only at your bank branch or inside the official verified bank app.',
      },
    ],
    officialOrg: 'India Post / Official Bank & 1930',
    officialPhone: '1930',
    officialUrlLabel: 'indiapost.gov.in',
    officialUrl: 'https://www.indiapost.gov.in',
    officialNoteMl: 'ബാങ്കുകളും കൊറിയർ കമ്പനികളും SMS-ലെ ചുരുക്കിയ ലിങ്കുകൾ വഴി കാർഡ് വിവരങ്ങളോ OTP-യോ ചോദിക്കില്ല.',
  },
  Safe: {
    titleMl: 'സുരക്ഷിത പരിശോധന',
    titleEn: 'General Safety Check',
    steps: [
      {
        ml: 'ഈ സന്ദേശത്തിൽ വ്യക്തമായ തട്ടിപ്പ് ലക്ഷണങ്ങൾ കാണുന്നില്ല, എങ്കിലും സംശയമുണ്ടെങ്കിൽ ഔദ്യോഗിക നമ്പറിൽ വിളിച്ചുറപ്പാക്കുക.',
        en: 'No major scam signs found, though always double-check via official phone numbers before paying.',
      },
    ],
    officialOrg: 'Cyber Safety Helpline',
    officialPhone: '1930',
    officialUrlLabel: 'cybercrime.gov.in',
    officialUrl: 'https://cybercrime.gov.in',
    officialNoteMl: 'സംശയമുള്ള ഏതൊരു പണമിടപാടിനും മുൻപ് കുടുംബാംഗങ്ങളോട് ചോദിക്കുന്നത് നല്ലതാണ്.',
  },
};

export function getRecoveryPlaybook(category: ScamCategory): RecoveryPlaybook {
  return PLAYBOOKS[category] ?? PLAYBOOKS['Courier / KYC'];
}

export function buildCybercrimeComplaintDraft(result: AnalysisResponse): string {
  const checkedAt = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const flags =
    result.redFlags.length > 0 ? result.redFlags.join(', ') : 'Suspicious request / urgency';

  return [
    'CYBER FRAUD / SCAM REPORT SUMMARY',
    `Date & Time Observed: ${checkedAt}`,
    `Suspected Category: ${result.category} (Risk Score: ${result.riskScore}/100)`,
    `Message Source: ${result.sourceType.toUpperCase()}`,
    `Detected Indicators: ${flags}`,
    '',
    'Suspicious Message Content (Personal details masked):',
    result.maskedText,
    '',
    'Summary:',
    result.englishSummary,
    '',
    'Action Requested: Requesting blocking/investigation of the sender number, URL, or payment handle under NCRP / 1930.',
  ].join('\n');
}

export function buildGuardianAlertText(
  guardianName: string,
  result: AnalysisResponse,
  siteOrigin: string,
): string {
  return [
    `Hi ${guardianName}, ഞാൻ സംശയമുള്ള ഒരു സന്ദേശം Suraksha AI-ൽ പരിശോധിച്ചു — ഇത് ശ്രദ്ധിക്കേണ്ടതാണ്:`,
    '',
    `⚠️ വിഭാഗം: ${result.category} (${result.verdict} · ${result.riskScore}/100)`,
    result.malayalamExplanation,
    '',
    `സന്ദേശം (വിവരങ്ങൾ മറച്ചത്): "${result.maskedText.slice(0, 220)}"`,
    '',
    `ഇതിന് മറുപടി കൊടുക്കണോ? പണം അയക്കുന്നതിന് മുൻപ് ദയവായി എന്നെ വിളിക്കൂ.`,
    `Checked on: ${siteOrigin}`,
  ].join('\n');
}
