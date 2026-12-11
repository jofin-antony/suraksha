export interface PiiMaskResult {
  maskedText: string;
  maskedCount: number;
  detectedTypes: string[];
}

const HELPLINE_WHITELIST = new Set(['1930', '112', '100', '1912', '18004251912']);

/**
 * Strips non-printable control characters while preserving Malayalam/Unicode text and newlines.
 */
export function sanitizeUserText(input: string): string {
  return (input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

/**
 * Scrubs sensitive Indian/Kerala PII before any AI call, TTS call, or PostgreSQL insert.
 */
export function maskPII(input: string): PiiMaskResult {
  let text = sanitizeUserText(input);
  let maskedCount = 0;
  const detectedTypes = new Set<string>();

  const replaceWithTag = (
    regex: RegExp,
    tag: string,
    label: string,
    shouldSkip?: (match: string) => boolean,
  ) => {
    text = text.replace(regex, (match) => {
      if (shouldSkip && shouldSkip(match)) {
        return match;
      }
      maskedCount += 1;
      detectedTypes.add(label);
      return tag;
    });
  };

  // 1. Email addresses (before UPI IDs so emails aren't mistaken for UPI)
  replaceWithTag(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    '[EMAIL_MASKED]',
    'Email',
  );

  // 2. Indian UPI IDs (e.g., rahul@okaxis, 9876543210@ybl, pay@ibl, shop@paytm)
  replaceWithTag(
    /\b[a-zA-Z0-9._-]{2,}@(okicici|okaxis|oksbi|okhdfcbank|ybl|ibl|axl|paytm|upi|apl|fbl|federal|sbi|icici|hdfc|barodampay|waaxis|wahdfcbank|wasbi|jio|airtel|slice|jupiteraxis|oksbi)\b/gi,
    '[UPI_MASKED]',
    'UPI ID',
  );

  // 3. PAN Card numbers (e.g., ABCDE1234F)
  replaceWithTag(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[PAN_MASKED]', 'PAN Card');

  // 4. Kerala & Indian vehicle registration numbers (e.g., KL-07-AB-1234, KL 01 C 9999, KL07AB1234)
  replaceWithTag(
    /\b(?:KL|KA|TN|MH|DL|AP|TS|GA|PY)[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{1,4}\b/gi,
    '[VEHICLE_MASKED]',
    'Vehicle Number',
  );

  // 5. Consumer IDs (KSEB / utility consumer numbers)
  replaceWithTag(
    /(?:consumer\s*(?:no|number|id)|c\.?\s*no\.?|കൺസ്യൂമർ\s*നമ്പർ)\s*[:#-]?\s*\d{6,15}/gi,
    '[CONSUMER_ID_MASKED]',
    'Consumer ID',
  );
  replaceWithTag(/\b11\d{11}\b/g, '[CONSUMER_ID_MASKED]', 'Consumer ID');

  // 6. Aadhaar numbers (12 digits grouped in 4s)
  replaceWithTag(
    /\b\d{4}[-\s]\d{4}[-\s]\d{4}\b/g,
    '[AADHAAR_MASKED]',
    'Aadhaar Number',
  );

  // 7. Indian mobile numbers (+91 / 91 prefix or 10-digit starting with 6-9, including spaced groups)
  replaceWithTag(
    /(?:\+91[\s-]?|91[\s-]?|0)?[6-9]\d{2}[\s-]?\d{2,3}[\s-]?\d{4,5}\b/g,
    '[PHONE_MASKED]',
    'Phone Number',
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (HELPLINE_WHITELIST.has(digits)) return true;
      return digits.length < 10 || digits.length > 12;
    },
  );

  // 8. Bank account / card / reference numbers (9-18 consecutive digits)
  replaceWithTag(
    /\b\d{9,18}\b/g,
    '[ACCOUNT_MASKED]',
    'Account / ID Number',
    (match) => HELPLINE_WHITELIST.has(match),
  );

  return {
    maskedText: text,
    maskedCount,
    detectedTypes: Array.from(detectedTypes),
  };
}
