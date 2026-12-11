export interface FaqEntry {
  question: string;
  answer: string;
}

export interface SeedTrendingScam {
  slug: string;
  titleEn: string;
  titleMl: string;
  category: string;
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE';
  summaryEn: string;
  summaryMl: string;
  sampleMessage: string;
  safetyStepsMl: string[];
  safetyStepsEn: string[];
  faqItems: FaqEntry[];
  reportCount: number;
}

export const INITIAL_TRENDING_SCAMS: SeedTrendingScam[] = [
  {
    slug: 'mparivahan-fake-traffic-echallan-apk',
    titleEn: 'Fake Traffic e-Challan & mParivahan .APK Scam in Kerala',
    titleMl: 'വ്യാജ ട്രാഫിക് ഇ-ചലാൻ (.APK) തട്ടിപ്പ് — കേരളം മുന്നറിയിപ്പ്',
    category: 'Fake Challan / APK',
    severity: 'CRITICAL',
    summaryEn:
      'Fraudsters send WhatsApp or SMS messages in Manglish/English claiming an unpaid Kerala MVD traffic fine and attach a malicious file like mParivahan_Challan.apk. Installing it lets attackers read bank OTPs and drain UPI accounts.',
    summaryMl:
      'നിങ്ങളുടെ വാഹനത്തിന് പിഴ (Traffic Fine) വന്നിട്ടുണ്ടെന്ന് പറഞ്ഞ് WhatsApp വഴി .apk ഫയലുകൾ അയക്കുന്ന തട്ടിപ്പ് കേരളത്തിൽ വ്യാപകമാണ്. ഈ ഫയൽ ഇൻസ്റ്റാൾ ചെയ്താൽ നിങ്ങളുടെ ഫോണിലെ ബാങ്ക് OTP-കളും പണവും നഷ്ടപ്പെടും.',
    sampleMessage:
      'KERALA MVD NOTICE: Vehicle [VEHICLE_MASKED] has pending e-Challan fine Rs.2000 for overspeeding. Download and install mParivahan_Vahan.apk immediately to view photo proof and pay before court notice.',
    safetyStepsMl: [
      'WhatsApp വഴി വരുന്ന ഒരു .apk ഫയലും ഫോണിൽ ഇൻസ്റ്റാൾ ചെയ്യരുത്.',
      'യഥാർത്ഥ ചലാൻ പരിശോധിക്കാൻ echallan.parivahan.gov.in എന്ന ഔദ്യോഗിക വെബ്സൈറ്റ് മാത്രം ഉപയോഗിക്കുക.',
      'അബദ്ധത്തിൽ ഫയൽ ഇൻസ്റ്റാൾ ചെയ്താൽ ഉടൻ ഫോണിന്റെ ഇന്റർനെറ്റ് ഓഫ് ചെയ്ത് 1930-ൽ വിളിക്കുക.',
    ],
    safetyStepsEn: [
      'Never install any .apk file received over WhatsApp or SMS.',
      'Verify official fines only at echallan.parivahan.gov.in.',
      'If installed by mistake, turn off mobile data/Wi-Fi immediately and call 1930.',
    ],
    faqItems: [
      {
        question: 'Does Kerala Police or MVD send .apk files on WhatsApp?',
        answer:
          'No. Kerala Motor Vehicles Department (MVD) never sends .apk installation files on WhatsApp. Official challan alerts only direct you to echallan.parivahan.gov.in.',
      },
      {
        question: 'What happens if an elder accidentally installs a fake challan APK?',
        answer:
          'The malware gains SMS read permissions, forwards banking OTPs to scammers, and can initiate unauthorized UPI or net-banking transfers. Immediately disable internet, call 1930, and uninstall the app in Safe Mode.',
      },
    ],
    reportCount: 428,
  },
  {
    slug: 'fake-kseb-electricity-bill-disconnection',
    titleEn: 'Fake KSEB Power Disconnection Tonight 9:30 PM Scam',
    titleMl: 'രാത്രി 9:30-ന് കറന്റ് കട്ട് ചെയ്യുമെന്ന വ്യാജ KSEB തട്ടിപ്പ്',
    category: 'KSEB / Utility',
    severity: 'CRITICAL',
    summaryEn:
      'Seniors receive urgent SMS or WhatsApp warnings saying KSEB electricity will be cut off tonight at 9:30 PM because last month’s bill was not updated, urging them to call a fake officer mobile number.',
    summaryMl:
      'കഴിഞ്ഞ മാസത്തെ ബിൽ അപ്‌ഡേറ്റ് ചെയ്യാത്തതിനാൽ ഇന്ന് രാത്രി 9:30-ന് കറന്റ് കട്ട് ചെയ്യുമെന്ന വ്യാജ സന്ദേശമാണിത്. പേടിപ്പിച്ച് പണം തട്ടാനാണ് തട്ടിപ്പുകാർ ഫോൺ നമ്പർ നൽകുന്നത്.',
    sampleMessage:
      'Dear Consumer, your KSEB electricity power will be disconnected tonight at 9.30 PM from electricity office because your previous month bill was not updated. Immediately contact our KSEB officer [PHONE_MASKED] for [CONSUMER_ID_MASKED].',
    safetyStepsMl: [
      'KSEB ഒരിക്കലും വ്യക്തിഗത മൊബൈൽ നമ്പറുകളിൽ വിളിക്കാൻ ആവശ്യപ്പെട്ട് SMS അയക്കില്ല.',
      'സംശയമുണ്ടെങ്കിൽ KSEB-യുടെ ഔദ്യോഗിക ടോൾ ഫ്രീ നമ്പറായ 1912-ൽ മാത്രം വിളിക്കുക.',
      'അവർ പറയുന്ന AnyDesk, TeamViewer പോലുള്ള സ്ക്രീൻ ഷെയറിങ് ആപ്പുകൾ ഒരിക്കലും ഇൻസ്റ്റാൾ ചെയ്യരുത്.',
    ],
    safetyStepsEn: [
      'KSEB never asks consumers to call personal 10-digit mobile numbers to prevent disconnection.',
      'Always verify electricity bill status on wss.kseb.in or call official toll-free 1912.',
      'Never install screen-sharing apps like AnyDesk or RustDesk on request.',
    ],
    faqItems: [
      {
        question: 'Does KSEB disconnect electricity at 9:30 PM via SMS warnings?',
        answer:
          'No. KSEB never sends personal mobile numbers or threatens sudden 9:30 PM disconnection via WhatsApp or random SMS.',
      },
      {
        question: 'What is the official KSEB customer care helpline in Kerala?',
        answer:
          'Call 1912 (24x7 official KSEB helpline) or check your consumer ID directly on the KSEB app or wss.kseb.in.',
      },
    ],
    reportCount: 392,
  },
  {
    slug: 'digital-arrest-cbi-trai-video-call-scam',
    titleEn: 'Digital Arrest Scam (Fake CBI, Police, TRAI & Customs Calls)',
    titleMl: 'ഡിജിറ്റൽ അറസ്റ്റ് തട്ടിപ്പ് (വ്യാജ പോലീസ്, CBI, TRAI വീഡിയോ കോൾ)',
    category: 'Digital Arrest',
    severity: 'CRITICAL',
    summaryEn:
      'Scammers impersonating TRAI, Mumbai Police, CBI, or Customs call elders via WhatsApp or Skype in fake uniforms, claiming an Aadhaar-linked parcel contains illegal items and placing them under "Digital Arrest" until money is transferred.',
    summaryMl:
      'നിങ്ങളുടെ ആധാർ ഉപയോഗിച്ച് അയച്ച പാഴ്‌സലിൽ ലഹരിമരുന്ന് ഉണ്ടെന്നും, നിങ്ങൾ CBI അല്ലെങ്കിൽ പോലീസ് നിരീക്ഷണത്തിലാണെന്നും (Digital Arrest) വീഡിയോ കോളിലൂടെ ഭീഷണിപ്പെടുത്തുന്ന തട്ടിപ്പാണിത്.',
    sampleMessage:
      'TRAI Urgent Notice: Your mobile number [PHONE_MASKED] and Aadhaar [AADHAAR_MASKED] are linked to illegal FedEx parcel and money laundering case. Stay on Skype video call under Digital Arrest with CBI officer or arrest warrant will be executed.',
    safetyStepsMl: [
      'ഇന്ത്യയിലെ നിയമത്തിൽ "ഡിജിറ്റൽ അറസ്റ്റ്" (Digital Arrest) എന്നൊന്നില്ല എന്ന് ഓർക്കുക.',
      'പോലീസോ CBI-യോ ഒരിക്കലും WhatsApp വീഡിയോ കോളിലൂടെ ചോദ്യം ചെയ്യുകയോ പണം ആവശ്യപ്പെടുകയോ ഇല്ല.',
      'ഭയപ്പെടാതെ ഉടൻ കോൾ കട്ട് ചെയ്യുക, കുടുംബാംഗങ്ങളോടും 1930-ലും വിവരം അറിയിക്കുക.',
    ],
    safetyStepsEn: [
      'There is NO legal provision called "Digital Arrest" in India.',
      'Police, CBI, Customs, and courts never conduct investigations or demand bail/verification deposits via WhatsApp or Skype.',
      'Disconnect the call immediately, inform family members, and report to 1930.',
    ],
    faqItems: [
      {
        question: 'Is "Digital Arrest" real under Indian law?',
        answer:
          'No. The Government of India and Kerala Police have repeatedly confirmed that Digital Arrest does not exist. Any video call demanding you stay on camera and transfer money is 100% fraud.',
      },
      {
        question: 'What should parents do if they receive a fake CBI or TRAI call?',
        answer:
          'Hang up immediately without sharing Aadhaar, bank balance, or OTP details. Call 1930 or your nearest Kerala Police station to verify.',
      },
    ],
    reportCount: 514,
  },
  {
    slug: 'upi-cashback-qr-pin-fraud-kerala',
    titleEn: 'UPI Cashback Reward & QR Code PIN Scam',
    titleMl: 'UPI ക്യാഷ്ബാക്ക് & QR കോഡ് വഴി പണം തട്ടുന്ന തട്ടിപ്പ്',
    category: 'UPI Fraud',
    severity: 'HIGH',
    summaryEn:
      'Fraudsters send fake Google Pay / PhonePe cashback links or OLX buyer QR codes telling victims to enter their UPI PIN to "receive" prize money. Entering a UPI PIN ALWAYS debits money.',
    summaryMl:
      'Google Pay ക്യാഷ്ബാക്ക് ലഭിച്ചെന്നോ, സാധനം വാങ്ങാൻ അഡ്വാൻസ് അയക്കുകയാണെന്നോ പറഞ്ഞ് QR കോഡ് സ്കാൻ ചെയ്ത് UPI PIN അടിക്കാൻ ആവശ്യപ്പെടുന്ന തട്ടിപ്പാണിത്.',
    sampleMessage:
      'Congratulations! Chetta ningalkku GPay Rs.4,999 cashback kittiyittund. Claim cheyyan link click cheythu UPI PIN enter cheyyuka: [UPI_MASKED]',
    safetyStepsMl: [
      'പണം ലഭിക്കാൻ (Receive money) ഒരിക്കലും UPI PIN അടിക്കേണ്ടതില്ല.',
      'നിങ്ങളുടെ അക്കൗണ്ടിൽ നിന്ന് പണം പോകുമ്പോൾ മാത്രമേ UPI PIN ആവശ്യമുള്ളൂ.',
      'അറിയാത്തവർ അയക്കുന്ന Collect Request-കളിൽ "Pay" അമർത്തരുത്.',
    ],
    safetyStepsEn: [
      'You NEVER need to enter your UPI PIN or scan a QR code to receive money.',
      'UPI PIN is only used to send money out of your bank account.',
      'Decline unknown UPI Collect Requests immediately.',
    ],
    faqItems: [
      {
        question: 'Do I need to enter my UPI PIN to receive cashback or payment?',
        answer:
          'Never. Entering your UPI PIN always authorizes an outgoing payment from your account, never an incoming credit.',
      },
    ],
    reportCount: 276,
  },
  {
    slug: 'kerala-work-from-home-part-time-job-scam',
    titleEn: 'Telegram Task & Fake Part-Time Job Offer Scam',
    titleMl: 'വ്യാജ വർക്ക് ഫ്രം ഹോം / ടെലഗ്രാം ടാസ്ക് ജോലി തട്ടിപ്പ്',
    category: 'Job Scam',
    severity: 'HIGH',
    summaryEn:
      'Messages in Manglish promise ₹3,000–₹8,000 daily income for liking YouTube videos or rating hotels on Telegram, then trap victims into depositing large "prepaid task" sums.',
    summaryMl:
      'വീട്ടിലിരുന്ന് YouTube വീഡിയോ ലൈക്ക് ചെയ്താൽ ദിവസവും 5000 രൂപ നേടാം എന്ന് പറഞ്ഞ് Telegram വഴി പണം നിക്ഷേപിക്കാൻ പ്രേരിപ്പിക്കുന്ന തട്ടിപ്പാണിത്.',
    sampleMessage:
      'Part time job offer! Veetil irunnu daily Rs.3000 to Rs.6000 earn cheyyam. Simple YouTube like task on Telegram. Message [PHONE_MASKED] now.',
    safetyStepsMl: [
      'ആദ്യം ചെറിയ തുക തന്ന് വിശ്വാസം നേടിയ ശേഷം വലിയ തുക നിക്ഷേപിക്കാൻ ആവശ്യപ്പെടുന്ന തട്ടിപ്പാണിത്.',
      'ജോലി നൽകുന്നതിന് മുൻപ് പണം (Registration/Task Deposit) ചോദിക്കുന്ന എല്ലാ ഓഫറുകളും വ്യാജമാണ്.',
    ],
    safetyStepsEn: [
      'Scammers pay small amounts initially to build trust before stealing large prepaid task deposits.',
      'Any job asking you to deposit money to unlock earnings is a scam.',
    ],
    faqItems: [
      {
        question: 'Why do Telegram task scams pay ₹150–₹300 at first?',
        answer:
          'They pay tiny sums early to convince victims the job is real, then lock bigger funds behind fake "VIP prepaid tasks" until the victim loses lakhs.',
      },
    ],
    reportCount: 198,
  },
];
