import fs from 'fs';
import os from 'os';
import path from 'path';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { INITIAL_TRENDING_SCAMS } from '../data/trendingScams.ts';
import { db } from './index.ts';
import { scamReports, trendingScams, users, type FaqEntry } from './schema.ts';
import { ensureSeeded, INITIAL_DATASET_REPORTS } from './seed.ts';

export interface ScamReportPublic {
  id: number;
  maskedText: string;
  languageTag: string;
  verdict: string;
  riskScore: number;
  category: string;
  redFlags: string[];
  malayalamExplanation: string;
  englishSummary: string;
  piiMaskedCount: number;
  sourceType: string;
  createdAt: Date;
}

export interface TrendingScamRecord {
  id: number;
  slug: string;
  titleEn: string;
  titleMl: string;
  category: string;
  severity: string;
  summaryEn: string;
  summaryMl: string;
  sampleMessage: string;
  safetyStepsMl: string[];
  safetyStepsEn: string[];
  faqItems: FaqEntry[];
  reportCount: number;
  updatedAt: Date;
}

interface StoredReport extends ScamReportPublic {
  userUid: string | null;
}

interface StoredUser {
  uid: string;
  email: string;
  guardianName: string | null;
  guardianPhone: string | null;
}

interface LocalStoreState {
  nextReportId: number;
  reports: StoredReport[];
  users: Record<string, StoredUser>;
}

const STORE_FILE = path.join(os.tmpdir(), 'suraksha-ai-store.json');

let pgAvailableCache: boolean | null = null;
let localState: LocalStoreState | null = null;

export function isPostgresAvailable(): boolean {
  if (pgAvailableCache !== null) {
    return pgAvailableCache;
  }

  const host = (process.env['SQL_HOST'] || '').trim();
  const user = (process.env['SQL_USER'] || '').trim();
  const dbName = (process.env['SQL_DB_NAME'] || '').trim();

  if (!host || !user || !dbName || host.includes('project:region:instance')) {
    pgAvailableCache = false;
    return false;
  }

  if (host.startsWith('/')) {
    const socketPath = path.join(host, '.s.PGSQL.5432');
    pgAvailableCache = fs.existsSync(socketPath);
    return pgAvailableCache;
  }

  pgAvailableCache = true;
  return true;
}

function getLocalState(): LocalStoreState {
  if (localState) {
    return localState;
  }

  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as {
        nextReportId?: number;
        reports?: Array<Omit<StoredReport, 'createdAt'> & { createdAt: string }>;
        users?: Record<string, StoredUser>;
      };
      if (Array.isArray(parsed.reports) && parsed.reports.length > 0) {
        localState = {
          nextReportId:
            typeof parsed.nextReportId === 'number'
              ? parsed.nextReportId
              : parsed.reports.length + 1,
          reports: parsed.reports.map((r) => ({
            ...r,
            createdAt: new Date(r.createdAt),
          })),
          users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        };
        return localState;
      }
    }
  } catch {
    // Fall back to fresh seeded state if cache file is unreadable
  }

  const now = Date.now();
  const seededReports: StoredReport[] = INITIAL_DATASET_REPORTS.map((r, idx) => ({
    id: idx + 1,
    maskedText: r.maskedText,
    languageTag: r.languageTag,
    verdict: r.verdict,
    riskScore: r.riskScore,
    category: r.category,
    redFlags: r.redFlags,
    malayalamExplanation: r.malayalamExplanation,
    englishSummary: r.englishSummary,
    piiMaskedCount: r.piiMaskedCount,
    sourceType: r.sourceType,
    userUid: null,
    createdAt: new Date(now - (INITIAL_DATASET_REPORTS.length - idx) * 60_000),
  }));

  localState = {
    nextReportId: seededReports.length + 1,
    reports: seededReports,
    users: {},
  };
  persistLocalState(localState);
  return localState;
}

function persistLocalState(state: LocalStoreState): void {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(state), 'utf-8');
  } catch {
    // Keep operating in memory if tmpfs write fails
  }
}

function getSeededTrendingScams(): TrendingScamRecord[] {
  const now = new Date();
  return [...INITIAL_TRENDING_SCAMS]
    .sort((a, b) => b.reportCount - a.reportCount)
    .map((item, idx) => ({
      id: idx + 1,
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
      updatedAt: now,
    }));
}

export async function ensureStoreReady(): Promise<void> {
  if (!isPostgresAvailable()) {
    getLocalState();
    return;
  }
  await ensureSeeded();
}

export async function upsertUser(uid: string, email: string): Promise<void> {
  if (isPostgresAvailable()) {
    await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      });
    return;
  }

  const state = getLocalState();
  const existing = state.users[uid];
  state.users[uid] = {
    uid,
    email,
    guardianName: existing?.guardianName ?? null,
    guardianPhone: existing?.guardianPhone ?? null,
  };
  persistLocalState(state);
}

export async function getUserGuardian(
  uid: string,
): Promise<{ name: string; phone: string } | null> {
  if (isPostgresAvailable()) {
    const rows = await db
      .select({
        guardianName: users.guardianName,
        guardianPhone: users.guardianPhone,
      })
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    const row = rows[0];
    if (!row?.guardianName || !row?.guardianPhone) {
      return null;
    }
    return { name: row.guardianName, phone: row.guardianPhone };
  }

  const state = getLocalState();
  const user = state.users[uid];
  if (!user?.guardianName || !user?.guardianPhone) {
    return null;
  }
  return { name: user.guardianName, phone: user.guardianPhone };
}

export async function saveUserGuardian(
  uid: string,
  email: string,
  guardian: { name: string; phone: string } | null,
): Promise<void> {
  if (isPostgresAvailable()) {
    await db
      .insert(users)
      .values({
        uid,
        email,
        guardianName: guardian ? guardian.name : null,
        guardianPhone: guardian ? guardian.phone : null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          guardianName: guardian ? guardian.name : null,
          guardianPhone: guardian ? guardian.phone : null,
        },
      });
    return;
  }

  const state = getLocalState();
  state.users[uid] = {
    uid,
    email,
    guardianName: guardian ? guardian.name : null,
    guardianPhone: guardian ? guardian.phone : null,
  };
  persistLocalState(state);
}

export async function insertScamReport(input: {
  maskedText: string;
  languageTag: string;
  verdict: string;
  riskScore: number;
  category: string;
  redFlags: string[];
  malayalamExplanation: string;
  englishSummary: string;
  piiMaskedCount: number;
  sourceType: string;
  userUid: string | null;
}): Promise<number | null> {
  if (isPostgresAvailable()) {
    const inserted = await db
      .insert(scamReports)
      .values({
        maskedText: input.maskedText,
        languageTag: input.languageTag,
        verdict: input.verdict,
        riskScore: input.riskScore,
        category: input.category,
        redFlags: input.redFlags,
        malayalamExplanation: input.malayalamExplanation,
        englishSummary: input.englishSummary,
        piiMaskedCount: input.piiMaskedCount,
        sourceType: input.sourceType,
        userUid: input.userUid,
      })
      .returning({ id: scamReports.id });
    return inserted[0]?.id ?? null;
  }

  const state = getLocalState();
  const id = state.nextReportId++;
  state.reports.unshift({
    id,
    maskedText: input.maskedText,
    languageTag: input.languageTag,
    verdict: input.verdict,
    riskScore: input.riskScore,
    category: input.category,
    redFlags: input.redFlags,
    malayalamExplanation: input.malayalamExplanation,
    englishSummary: input.englishSummary,
    piiMaskedCount: input.piiMaskedCount,
    sourceType: input.sourceType,
    userUid: input.userUid,
    createdAt: new Date(),
  });
  if (state.reports.length > 500) {
    state.reports = state.reports.slice(0, 500);
  }
  persistLocalState(state);
  return id;
}

export async function queryDatasetReports(filters: {
  q?: string;
  category?: string;
  language?: string;
  verdict?: string;
  limit: number;
}): Promise<ScamReportPublic[]> {
  if (isPostgresAvailable()) {
    const conditions = [];
    if (filters.category) {
      conditions.push(eq(scamReports.category, filters.category));
    }
    if (filters.language) {
      conditions.push(eq(scamReports.languageTag, filters.language));
    }
    if (filters.verdict) {
      conditions.push(eq(scamReports.verdict, filters.verdict));
    }
    if (filters.q) {
      const pattern = `%${filters.q}%`;
      conditions.push(
        or(
          ilike(scamReports.maskedText, pattern),
          ilike(scamReports.category, pattern),
          ilike(scamReports.malayalamExplanation, pattern),
          ilike(scamReports.englishSummary, pattern),
        ),
      );
    }

    return db
      .select({
        id: scamReports.id,
        maskedText: scamReports.maskedText,
        languageTag: scamReports.languageTag,
        verdict: scamReports.verdict,
        riskScore: scamReports.riskScore,
        category: scamReports.category,
        redFlags: scamReports.redFlags,
        malayalamExplanation: scamReports.malayalamExplanation,
        englishSummary: scamReports.englishSummary,
        piiMaskedCount: scamReports.piiMaskedCount,
        sourceType: scamReports.sourceType,
        createdAt: scamReports.createdAt,
      })
      .from(scamReports)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(scamReports.createdAt))
      .limit(filters.limit);
  }

  const state = getLocalState();
  const qLower = filters.q?.toLowerCase();

  return state.reports
    .filter((r) => {
      if (filters.category && r.category !== filters.category) return false;
      if (filters.language && r.languageTag !== filters.language) return false;
      if (filters.verdict && r.verdict !== filters.verdict) return false;
      if (qLower) {
        const haystack = [
          r.maskedText,
          r.category,
          r.malayalamExplanation,
          r.englishSummary,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(qLower)) return false;
      }
      return true;
    })
    .slice(0, filters.limit)
    .map(({ userUid: _uid, ...publicFields }) => publicFields);
}

export async function queryUserScans(
  uid: string,
  limit = 50,
): Promise<ScamReportPublic[]> {
  if (isPostgresAvailable()) {
    return db
      .select({
        id: scamReports.id,
        maskedText: scamReports.maskedText,
        languageTag: scamReports.languageTag,
        verdict: scamReports.verdict,
        riskScore: scamReports.riskScore,
        category: scamReports.category,
        redFlags: scamReports.redFlags,
        malayalamExplanation: scamReports.malayalamExplanation,
        englishSummary: scamReports.englishSummary,
        piiMaskedCount: scamReports.piiMaskedCount,
        sourceType: scamReports.sourceType,
        createdAt: scamReports.createdAt,
      })
      .from(scamReports)
      .where(eq(scamReports.userUid, uid))
      .orderBy(desc(scamReports.createdAt))
      .limit(limit);
  }

  const state = getLocalState();
  return state.reports
    .filter((r) => r.userUid === uid)
    .slice(0, limit)
    .map(({ userUid: _uid, ...publicFields }) => publicFields);
}

export async function getTrendingScams(): Promise<TrendingScamRecord[]> {
  if (isPostgresAvailable()) {
    return db
      .select()
      .from(trendingScams)
      .orderBy(desc(trendingScams.reportCount));
  }
  return getSeededTrendingScams();
}

export async function getTrendingScamBySlug(
  slug: string,
): Promise<TrendingScamRecord | null> {
  if (isPostgresAvailable()) {
    const rows = await db
      .select()
      .from(trendingScams)
      .where(eq(trendingScams.slug, slug))
      .limit(1);
    return rows[0] ?? null;
  }
  return getSeededTrendingScams().find((s) => s.slug === slug) ?? null;
}

export async function getTrendingSlugs(): Promise<
  { slug: string; updatedAt: Date }[]
> {
  if (isPostgresAvailable()) {
    return db
      .select({ slug: trendingScams.slug, updatedAt: trendingScams.updatedAt })
      .from(trendingScams);
  }
  return getSeededTrendingScams().map((s) => ({
    slug: s.slug,
    updatedAt: s.updatedAt,
  }));
}
