import { integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export interface FaqEntry {
  question: string;
  answer: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  guardianName: text('guardian_name'),
  guardianPhone: text('guardian_phone'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const scamReports = pgTable('scam_reports', {
  id: serial('id').primaryKey(),
  maskedText: text('masked_text').notNull(),
  languageTag: text('language_tag').notNull(),
  verdict: text('verdict').notNull(),
  riskScore: integer('risk_score').notNull(),
  category: text('category').notNull(),
  redFlags: jsonb('red_flags').$type<string[]>().notNull(),
  malayalamExplanation: text('malayalam_explanation').notNull(),
  englishSummary: text('english_summary').notNull(),
  piiMaskedCount: integer('pii_masked_count').default(0).notNull(),
  sourceType: text('source_type').default('text').notNull(),
  userUid: text('user_uid'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const trendingScams = pgTable('trending_scams', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  titleEn: text('title_en').notNull(),
  titleMl: text('title_ml').notNull(),
  category: text('category').notNull(),
  severity: text('severity').notNull(),
  summaryEn: text('summary_en').notNull(),
  summaryMl: text('summary_ml').notNull(),
  sampleMessage: text('sample_message').notNull(),
  safetyStepsMl: jsonb('safety_steps_ml').$type<string[]>().notNull(),
  safetyStepsEn: jsonb('safety_steps_en').$type<string[]>().notNull(),
  faqItems: jsonb('faq_items').$type<FaqEntry[]>().notNull(),
  reportCount: integer('report_count').default(0).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type ScamReportRow = typeof scamReports.$inferSelect;
export type TrendingScamRow = typeof trendingScams.$inferSelect;
