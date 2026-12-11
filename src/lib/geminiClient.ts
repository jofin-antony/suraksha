import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const apiKey = process.env['GEMINI_API_KEY'];

export const ai = new GoogleGenAI({
  apiKey: apiKey || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client required for Gemini 3.8 TTS speechMetadata & speechConfig
export const ttsAi = new GoogleGenAI({
  apiKey: apiKey || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export interface AnalyzedScamResult {
  verdict: 'SCAM' | 'SUSPICIOUS' | 'SAFE';
  riskScore: number;
  category:
    | 'Fake Challan / APK'
    | 'Digital Arrest'
    | 'KSEB / Utility'
    | 'UPI Fraud'
    | 'Job Scam'
    | 'Courier / KYC'
    | 'Safe';
  languageTag: 'Manglish' | 'Malayalam' | 'Code-Mixed' | 'English';
  redFlags: string[];
  malayalamExplanation: string;
  englishSummary: string;
}

const SYSTEM_INSTRUCTION = `You are Suraksha AI (സുരക്ഷ AI), Kerala's trusted elder-friendly cyber safety advisor.
Analyze SMS messages, WhatsApp forwards, OCR screenshot text, or transcribed phone call descriptions written in Malayalam, Manglish (Malayalam written in English script, e.g., "ningalkku cashback kittiyittund", "current cut cheyyum"), English, or Code-Mixed text.

Your audience is 60–80 year old parents and families in Kerala.
Rules:
1. Detect Kerala-specific scams accurately:
   - Fake Traffic e-Challan (.apk files, fake mParivahan/Kerala MVD links)
   - Digital Arrest (impersonating CBI, TRAI, Police, Customs, FedEx, Narcotics, threatening arrest warrants or Skype/WhatsApp video interrogation)
   - KSEB / Utility Disconnection ("tonight 9:30 PM power cut", fake officer mobile numbers, consumer number threats)
   - UPI Fraud (asking to enter UPI PIN, scan QR to receive money/cashback, unknown collect requests)
   - Job Scam (work from home, Telegram YouTube-like tasks, prepaid deposit jobs)
   - Courier / KYC (SBI/Federal Bank/Canara/Aadhaar/PAN KYC suspension links, fake India Post/DHL parcels)
2. Write "malayalamExplanation" in NATURAL, GRAMMATICALLY PERFECT, WARM KERALA MALAYALAM (ശുദ്ധവും ലളിതവുമായ മലയാളം):
   - Use natural spoken Kerala phrasing that sounds completely natural when read aloud to an elderly parent (2–3 short, clear sentences).
   - Avoid awkward literal English-to-Malayalam translations, robotic passive voice, or unnecessary technical jargon.
   - Example tone: "ഇതൊരു തട്ടിപ്പ് സന്ദേശമാണ്, ഒട്ടും പേടിക്കേണ്ടതില്ല. KSEB ഒരിക്കലും രാത്രി വൈദ്യുതി വിച്ഛേദിക്കുമെന്ന് പറഞ്ഞ് സ്വകാര്യ ഫോൺ നമ്പറിലേക്ക് വിളിക്കാൻ ആവശ്യപ്പെടില്ല. ഈ സന്ദേശത്തിൽ മറുപടി നൽകാതെ ഉടൻ കളയുക, സംശയമുണ്ടെങ്കിൽ 1912-ലോ 1930-ലോ വിളിക്കുക."
3. Extract exact red-flag phrases from the input text (verbatim substrings where possible) in "redFlags".
4. Classify languageTag strictly as one of: "Manglish", "Malayalam", "Code-Mixed", "English".`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    verdict: {
      type: Type.STRING,
      enum: ['SCAM', 'SUSPICIOUS', 'SAFE'],
      description: 'Overall safety verdict.',
    },
    riskScore: {
      type: Type.INTEGER,
      description: 'Risk score from 0 (completely safe) to 100 (confirmed scam).',
    },
    category: {
      type: Type.STRING,
      enum: [
        'Fake Challan / APK',
        'Digital Arrest',
        'KSEB / Utility',
        'UPI Fraud',
        'Job Scam',
        'Courier / KYC',
        'Safe',
      ],
      description: 'Primary scam category or Safe.',
    },
    languageTag: {
      type: Type.STRING,
      enum: ['Manglish', 'Malayalam', 'Code-Mixed', 'English'],
      description: 'Detected script/language mix.',
    },
    redFlags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exact suspicious phrases or red flags spotted in the message.',
    },
    malayalamExplanation: {
      type: Type.STRING,
      description:
        'Grammatically natural, clear, reassuring everyday Kerala Malayalam explanation (2-3 short sentences suitable to be read aloud).',
    },
    englishSummary: {
      type: Type.STRING,
      description: 'Concise 1-2 sentence explanation in plain English.',
    },
  },
  required: [
    'verdict',
    'riskScore',
    'category',
    'languageTag',
    'redFlags',
    'malayalamExplanation',
    'englishSummary',
  ],
};

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

async function callModel(model: string, maskedMessage: string) {
  const isHydrogen = model === 'gemini-4-hydrogen';
  return ai.models.generateContent({
    model,
    contents: `Analyze this message or call transcript for Kerala cyber scams. Personal PII has already been masked as tokens like [PHONE_MASKED], [UPI_MASKED], [VEHICLE_MASKED], [AADHAAR_MASKED].\n\nMESSAGE:\n"""\n${maskedMessage}\n"""`,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      ...(isHydrogen ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
    },
  });
}

export async function analyzeMessageWithGemini(
  maskedMessage: string,
): Promise<AnalyzedScamResult> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const attempts = [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ];
  let lastError: unknown;
  let response: Awaited<ReturnType<typeof callModel>> | null = null;

  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    try {
      response = await callModel(model, maskedMessage);
      break;
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || i === attempts.length - 1) {
        break;
      }
      await new Promise((r) => setTimeout(r, 450 * (i + 1)));
    }
  }

  if (!response) {
    if (isTransientError(lastError)) {
      throw new Error(
        'AI service is momentarily busy. Please wait a few seconds and tap Check Message again.',
      );
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to analyze message with Gemini.');
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty response returned from Gemini.');
  }

  const parsed = JSON.parse(rawText) as AnalyzedScamResult;
  return {
    verdict: parsed.verdict,
    riskScore: Math.max(0, Math.min(100, Math.round(Number(parsed.riskScore) || 0))),
    category: parsed.category,
    languageTag: parsed.languageTag,
    redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.slice(0, 8) : [],
    malayalamExplanation: parsed.malayalamExplanation,
    englishSummary: parsed.englishSummary,
  };
}

export interface AnalyzedScreenshotResult extends AnalyzedScamResult {
  extractedText: string;
}

const SCREENSHOT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    ...RESPONSE_SCHEMA.properties,
    extractedText: {
      type: Type.STRING,
      description:
        'All visible message text, URLs, and attachment names read from the screenshot, with personal phone numbers replaced as [PHONE_MASKED] and UPI IDs as [UPI_MASKED].',
    },
  },
  required: [...RESPONSE_SCHEMA.required, 'extractedText'],
};

async function callVisionModel(
  model: string,
  imageBase64: string,
  mimeType: string,
) {
  const isHydrogen = model === 'gemini-4-hydrogen';
  return ai.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          {
            text: 'Read all visible text, links, file names (such as .apk), sender headers, and payment requests from this WhatsApp/SMS/payment screenshot. Extract the text into extractedText (masking personal phone numbers as [PHONE_MASKED] and UPI IDs as [UPI_MASKED]) and analyze it for Kerala cyber scams. If no readable message is found in the image, set extractedText to "" and explain politely in malayalamExplanation.',
          },
        ],
      },
    ],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: SCREENSHOT_RESPONSE_SCHEMA,
      ...(isHydrogen ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
    },
  });
}

export async function analyzeScreenshotWithGemini(
  imageBase64: string,
  mimeType: string,
): Promise<AnalyzedScreenshotResult> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const attempts = [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ];
  let lastError: unknown;
  let response: Awaited<ReturnType<typeof callVisionModel>> | null = null;

  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    try {
      response = await callVisionModel(model, imageBase64, mimeType);
      break;
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || i === attempts.length - 1) {
        break;
      }
      await new Promise((r) => setTimeout(r, 450 * (i + 1)));
    }
  }

  if (!response) {
    if (isTransientError(lastError)) {
      throw new Error(
        'AI service is momentarily busy. Please wait a few seconds and upload the screenshot again.',
      );
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to read screenshot with Gemini.');
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty response returned from Gemini.');
  }

  const parsed = JSON.parse(rawText) as AnalyzedScreenshotResult;
  return {
    extractedText: typeof parsed.extractedText === 'string' ? parsed.extractedText.trim() : '',
    verdict: parsed.verdict,
    riskScore: Math.max(0, Math.min(100, Math.round(Number(parsed.riskScore) || 0))),
    category: parsed.category,
    languageTag: parsed.languageTag,
    redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.slice(0, 8) : [],
    malayalamExplanation: parsed.malayalamExplanation,
    englishSummary: parsed.englishSummary,
  };
}

async function callAudioModel(
  model: string,
  audioBase64: string,
  mimeType: string,
) {
  const isHydrogen = model === 'gemini-4-hydrogen';
  return ai.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          {
            text: 'Listen to this Malayalam, Manglish, or English voice recording describing a suspicious phone call, WhatsApp message, or SMS. Transcribe what the speaker said into extractedText (masking personal phone numbers as [PHONE_MASKED] and UPI IDs as [UPI_MASKED]) and analyze whether it is a Kerala cyber scam. If no clear speech is audible, set extractedText to "".',
          },
        ],
      },
    ],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: SCREENSHOT_RESPONSE_SCHEMA,
      ...(isHydrogen ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
    },
  });
}

export async function analyzeAudioWithGemini(
  audioBase64: string,
  mimeType: string,
): Promise<AnalyzedScreenshotResult> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const attempts = [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ];
  let lastError: unknown;
  let response: Awaited<ReturnType<typeof callAudioModel>> | null = null;

  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    try {
      response = await callAudioModel(model, audioBase64, mimeType);
      break;
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || i === attempts.length - 1) {
        break;
      }
      await new Promise((r) => setTimeout(r, 450 * (i + 1)));
    }
  }

  if (!response) {
    if (isTransientError(lastError)) {
      throw new Error(
        'AI service is momentarily busy. Please wait a few seconds and try recording again.',
      );
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to analyze voice recording with Gemini.');
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty response returned from Gemini.');
  }

  const parsed = JSON.parse(rawText) as AnalyzedScreenshotResult;
  return {
    extractedText: typeof parsed.extractedText === 'string' ? parsed.extractedText.trim() : '',
    verdict: parsed.verdict,
    riskScore: Math.max(0, Math.min(100, Math.round(Number(parsed.riskScore) || 0))),
    category: parsed.category,
    languageTag: parsed.languageTag,
    redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.slice(0, 8) : [],
    malayalamExplanation: parsed.malayalamExplanation,
    englishSummary: parsed.englishSummary,
  };
}

export async function generateMalayalamSpeechWav(
  text: string,
): Promise<{ audioBase64: string; mimeType: string }> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style:
                'Warm, calm, respectful native Kerala Malayalam speaker speaking clearly at a gentle pace for an elderly parent',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const inline = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline?.data) {
    throw new Error('Failed to generate Malayalam audio.');
  }

  return {
    audioBase64: inline.data,
    mimeType: inline.mimeType || 'audio/wav',
  };
}
