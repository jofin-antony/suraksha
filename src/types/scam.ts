import type { InstantPreCheckResult } from '../lib/instantPreCheck.ts';

export type VerdictType = 'SCAM' | 'SUSPICIOUS' | 'SAFE';

export type ScamCategory =
  | 'Fake Challan / APK'
  | 'Digital Arrest'
  | 'KSEB / Utility'
  | 'UPI Fraud'
  | 'Job Scam'
  | 'Courier / KYC'
  | 'Safe';

export type LanguageTag = 'Manglish' | 'Malayalam' | 'Code-Mixed' | 'English';

export interface AnalysisResponse {
  id: number | null;
  verdict: VerdictType;
  riskScore: number;
  category: ScamCategory;
  languageTag: LanguageTag;
  redFlags: string[];
  malayalamExplanation: string;
  englishSummary: string;
  maskedText: string;
  piiMaskedCount: number;
  piiTypesDetected: string[];
  instantPreCheck: InstantPreCheckResult;
  sourceType: 'text' | 'ocr' | 'voice';
  savedToDataset: boolean;
  isOfflineFallback?: boolean;
}

export interface DatasetReportItem {
  id: number;
  maskedText: string;
  languageTag: LanguageTag;
  verdict: VerdictType;
  riskScore: number;
  category: ScamCategory;
  redFlags: string[];
  malayalamExplanation: string;
  englishSummary: string;
  piiMaskedCount: number;
  sourceType: string;
  createdAt: string;
}

export interface TrendingScamItem {
  id: number;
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
  faqItems: { question: string; answer: string }[];
  reportCount: number;
  updatedAt: string;
}
