import { sql } from 'drizzle-orm';
import { INITIAL_TRENDING_SCAMS } from '../data/trendingScams.ts';
import { db } from './index.ts';
import { scamReports, trendingScams } from './schema.ts';

export { INITIAL_TRENDING_SCAMS };

export const INITIAL_DATASET_REPORTS = [
  {
    maskedText:
      'Dear consumer your KSEB power will be disconnected tonight at 9.30 PM because previous month bill was not updated. Immediately contact officer [PHONE_MASKED] for [CONSUMER_ID_MASKED].',
    languageTag: 'Code-Mixed',
    verdict: 'SCAM',
    riskScore: 96,
    category: 'KSEB / Utility',
    redFlags: ['disconnected tonight at 9.30 PM', 'contact officer [PHONE_MASKED]', 'previous month bill was not updated'],
    malayalamExplanation:
      'ഇതൊരു വ്യാജ KSEB സന്ദേശമാണ്. വൈദ്യുതി ബോർഡ് ഒരിക്കലും രാത്രി കറന്റ് കട്ട് ചെയ്യുമെന്ന് പറഞ്ഞ് സ്വകാര്യ മൊബൈൽ നമ്പറുകളിലേക്ക് വിളിക്കാൻ ആവശ്യപ്പെടില്ല. പേടിക്കേണ്ടതില്ല, 1912-ൽ മാത്രം വിളിക്കുക.',
    englishSummary: 'Fake KSEB urgency threat impersonating electricity board officers.',
    piiMaskedCount: 2,
    sourceType: 'text',
  },
  {
    maskedText:
      'Kerala MVD e-Challan Notice: Vehicle [VEHICLE_MASKED] fine Rs.2000 pending. Download mParivahan_Fine.apk and pay now: https://bit.ly/mvd-fine',
    languageTag: 'Code-Mixed',
    verdict: 'SCAM',
    riskScore: 99,
    category: 'Fake Challan / APK',
    redFlags: ['mParivahan_Fine.apk', 'https://bit.ly/mvd-fine', 'fine Rs.2000 pending'],
    malayalamExplanation:
      'വളരെ അപകടകരമായ തട്ടിപ്പ്! MVD ഒരിക്കലും WhatsApp വഴി .apk ഫയലുകൾ അയക്കില്ല. ഈ ഫയൽ ഇൻസ്റ്റാൾ ചെയ്താൽ നിങ്ങളുടെ ഫോണിലെ ബാങ്ക് OTP-കൾ മോഷ്ടിക്കപ്പെടും.',
    englishSummary: 'Malicious Android APK disguised as a Kerala MVD traffic e-Challan.',
    piiMaskedCount: 1,
    sourceType: 'ocr',
  },
  {
    maskedText:
      'Chetta ningalkku GPay scratch cardil Rs.4500 cashback kittiyittund. Bankil credit aavan link click cheythu UPI PIN adikkanam [UPI_MASKED].',
    languageTag: 'Manglish',
    verdict: 'SCAM',
    riskScore: 95,
    category: 'UPI Fraud',
    redFlags: ['cashback kittiyittund', 'UPI PIN adikkanam'],
    malayalamExplanation:
      'ഇതൊരു തട്ടിപ്പാണ്! അക്കൗണ്ടിലേക്ക് പണം വരാൻ ഒരിക്കലും UPI PIN അടിക്കേണ്ടതില്ല. PIN അടിച്ചാൽ നിങ്ങളുടെ അക്കൗണ്ടിൽ നിന്ന് പണം നഷ്ടപ്പെടും.',
    englishSummary: 'Manglish UPI cashback lure tricking users into entering their UPI PIN.',
    piiMaskedCount: 1,
    sourceType: 'text',
  },
  {
    maskedText:
      'നിങ്ങളുടെ ആധാർ കാർഡ് [AADHAAR_MASKED] ഉപയോഗിച്ച പാഴ്‌സലിൽ ലഹരിമരുന്ന് കണ്ടെത്തിയിട്ടുണ്ട്. ഉടൻ CBI ഉദ്യോഗസ്ഥനുമായി Skype വീഡിയോ കോളിൽ വരുക. നിങ്ങൾ ഡിജിറ്റൽ അറസ്റ്റിലാണ്.',
    languageTag: 'Malayalam',
    verdict: 'SCAM',
    riskScore: 99,
    category: 'Digital Arrest',
    redFlags: ['ലഹരിമരുന്ന് കണ്ടെത്തിയിട്ടുണ്ട്', 'CBI ഉദ്യോഗസ്ഥനുമായി Skype വീഡിയോ കോളിൽ', 'ഡിജിറ്റൽ അറസ്റ്റിലാണ്'],
    malayalamExplanation:
      'ഭയപ്പെടരുത്! ഇന്ത്യയിൽ "ഡിജിറ്റൽ അറസ്റ്റ്" എന്നൊരു നിയമമില്ല. പോലീസോ CBI-യോ വീഡിയോ കോളിൽ വന്ന് പണം ചോദിക്കില്ല. ഉടൻ ഫോൺ കട്ട് ചെയ്ത് 1930-ൽ വിളിക്കുക.',
    englishSummary: 'Malayalam Digital Arrest extortion threat impersonating CBI and courier customs.',
    piiMaskedCount: 1,
    sourceType: 'voice',
  },
  {
    maskedText:
      'SBI YONO Alert: Your bank account [ACCOUNT_MASKED] will be blocked today! Update PAN KYC immediately via bit.ly/sbi-kyc-fast or lose access.',
    languageTag: 'English',
    verdict: 'SCAM',
    riskScore: 94,
    category: 'Courier / KYC',
    redFlags: ['account will be blocked today', 'Update PAN KYC immediately', 'bit.ly/sbi-kyc-fast'],
    malayalamExplanation:
      'ബാങ്കുകൾ ഒരിക്കലും SMS ലിങ്കുകൾ വഴി PAN/KYC അപ്‌ഡേറ്റ് ചെയ്യാൻ ആവശ്യപ്പെടില്ല. ലിങ്കിൽ ക്ലിക്ക് ചെയ്യരുത്, സംശയമുണ്ടെങ്കിൽ നേരിട്ട് ബാങ്ക് ശാഖയിൽ അന്വേഷിക്കുക.',
    englishSummary: 'Phishing KYC suspension message using a shortened link.',
    piiMaskedCount: 1,
    sourceType: 'text',
  },
  {
    maskedText:
      'Amma, njan vaikitt 6 manikku veetil ethum. Chaya kudikkan enthelum undakki vekkane. Office il ninnum erangi.',
    languageTag: 'Manglish',
    verdict: 'SAFE',
    riskScore: 4,
    category: 'Safe',
    redFlags: [],
    malayalamExplanation:
      'ഈ സന്ദേശം സുരക്ഷിതമാണെന്ന് തോന്നുന്നു. ഇതിൽ സംശയാസ്പദമായ ലിങ്കുകളോ പണം ചോദിക്കലോ ഭീഷണിയോ ഇല്ല. സാധാരണ കുടുംബ സന്ദേശമാണ്.',
    englishSummary: 'Normal personal Manglish family message with zero financial or phishing risk.',
    piiMaskedCount: 0,
    sourceType: 'text',
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }
  seedPromise = (async () => {
    try {
      for (const item of INITIAL_TRENDING_SCAMS) {
        await db
          .insert(trendingScams)
          .values({
            slug: item.slug,
            titleEn: item.titleEn,
            titleMl: item.titleMl,
            category: item.category,
            severity: item.severity,
            summaryEn: item.summaryEn,
            summaryMl: item.summaryMl,
            sampleMessage: item.sampleMessage,
            safetyStepsMl: item.safetyStepsMl,
            safetyStepsEn: item.safetyStepsEn,
            faqItems: item.faqItems,
            reportCount: item.reportCount,
          })
          .onConflictDoNothing({ target: trendingScams.slug });
      }

      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(scamReports);

      if (count === 0) {
        await db.insert(scamReports).values(INITIAL_DATASET_REPORTS);
      }
    } catch (error) {
      seedPromise = null;
      console.error('Database seeding failed:', error);
    }
  })();

  return seedPromise;
}
