import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import { scamReports, trendingScams, users } from './src/db/schema.ts';
import { ensureSeeded, INITIAL_TRENDING_SCAMS } from './src/db/seed.ts';
import {
  analyzeAudioWithGemini,
  analyzeMessageWithGemini,
  analyzeScreenshotWithGemini,
  generateMalayalamSpeechWav,
} from './src/lib/geminiClient.ts';
import { runInstantPreCheck } from './src/lib/instantPreCheck.ts';
import { maskPII, sanitizeUserText } from './src/lib/piiMasker.ts';
import { checkRateLimit } from './src/lib/rateLimit.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBaseUrl(req: express.Request): string {
  const configured = process.env['APP_URL'];
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '4mb' }));

  // 1. Analyze Endpoint (PII Scrubber + Instant Pre-Check + Gemini 2.5 Flash + DB Save)
  app.post('/api/analyze', optionalAuth, async (req: AuthRequest, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = checkRateLimit(`analyze:${clientIp}`, 25, 60_000);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many scan requests. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
        errorMl: `ദയവായി ${limit.retryAfterSeconds} സെക്കൻഡ് കാത്തിരുന്ന് വീണ്ടും ശ്രമിക്കുക.`,
      });
      return;
    }

    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const sourceType =
      req.body?.sourceType === 'ocr' || req.body?.sourceType === 'voice'
        ? req.body.sourceType
        : 'text';
    const saveToDataset = req.body?.saveToDataset !== false;

    if (!rawMessage || rawMessage.length < 4) {
      res.status(400).json({
        error: 'Please enter or paste a message to analyze (at least 4 characters).',
      });
      return;
    }

    if (rawMessage.length > 4000) {
      res.status(400).json({
        error: 'Message is too long. Please keep it under 4,000 characters.',
      });
      return;
    }

    // Scrub PII BEFORE any AI call or database storage
    const piiResult = maskPII(rawMessage);
    const instantPreCheck = runInstantPreCheck(rawMessage);

    try {
      await ensureSeeded();

      const aiResult = await analyzeMessageWithGemini(piiResult.maskedText);

      // Merge any deterministic critical red flags found by instant pre-check
      const mergedRedFlags = Array.from(
        new Set([...aiResult.redFlags, ...instantPreCheck.matchedPhrases]),
      ).slice(0, 10);

      let finalVerdict = aiResult.verdict;
      let finalScore = aiResult.riskScore;
      if (instantPreCheck.hasCriticalThreat && finalVerdict === 'SAFE') {
        finalVerdict = 'SUSPICIOUS';
        finalScore = Math.max(finalScore, instantPreCheck.instantScore);
      }

      const userUid = req.user?.uid ?? null;
      if (req.user) {
        await db
          .insert(users)
          .values({
            uid: req.user.uid,
            email: req.user.email ?? '',
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { email: req.user.email ?? '' },
          });
      }

      let savedReportId: number | null = null;
      if (saveToDataset) {
        const inserted = await db
          .insert(scamReports)
          .values({
            maskedText: piiResult.maskedText,
            languageTag: aiResult.languageTag,
            verdict: finalVerdict,
            riskScore: finalScore,
            category: aiResult.category,
            redFlags: mergedRedFlags,
            malayalamExplanation: aiResult.malayalamExplanation,
            englishSummary: aiResult.englishSummary,
            piiMaskedCount: piiResult.maskedCount,
            sourceType,
            userUid,
          })
          .returning({ id: scamReports.id });
        savedReportId = inserted[0]?.id ?? null;
      }

      res.json({
        id: savedReportId,
        verdict: finalVerdict,
        riskScore: finalScore,
        category: aiResult.category,
        languageTag: aiResult.languageTag,
        redFlags: mergedRedFlags,
        malayalamExplanation: aiResult.malayalamExplanation,
        englishSummary: aiResult.englishSummary,
        maskedText: piiResult.maskedText,
        piiMaskedCount: piiResult.maskedCount,
        piiTypesDetected: piiResult.detectedTypes,
        instantPreCheck,
        sourceType,
        savedToDataset: Boolean(savedReportId),
      });
    } catch (error: unknown) {
      console.error('Analysis error:', error);
      const errMessage =
        error instanceof Error ? error.message : 'Unable to complete AI analysis right now.';
      const statusCode = errMessage.includes('GEMINI_API_KEY')
        ? 503
        : errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 502;

      res.status(statusCode).json({
        error: errMessage,
        maskedText: piiResult.maskedText,
        piiMaskedCount: piiResult.maskedCount,
        piiTypesDetected: piiResult.detectedTypes,
        instantPreCheck,
      });
    }
  });

  // 1a. Screenshot Analysis Endpoint (Gemini Multimodal Vision + PII Mask + DB Save)
  app.post('/api/analyze-image', optionalAuth, async (req: AuthRequest, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = checkRateLimit(`analyze-img:${clientIp}`, 20, 60_000);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many screenshot scans. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
      });
      return;
    }

    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeType =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
    const saveToDataset = req.body?.saveToDataset !== false;

    const allowedImageMimes = new Set([
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif',
    ]);

    if (!imageBase64 || imageBase64.length < 100 || !allowedImageMimes.has(mimeType)) {
      res.status(400).json({
        error: 'Please upload a valid PNG, JPG, or WebP screenshot.',
      });
      return;
    }

    if (imageBase64.length > 3_500_000) {
      res.status(400).json({
        error: 'Screenshot is too large. Please choose a smaller image.',
      });
      return;
    }

    try {
      await ensureSeeded();

      const aiResult = await analyzeScreenshotWithGemini(imageBase64, mimeType);
      const cleanExtracted = sanitizeUserText(
        aiResult.extractedText || aiResult.englishSummary || '',
      );

      if (cleanExtracted.length < 4) {
        res.status(400).json({
          error: 'Could not read any message text from this screenshot. Try a clearer image or paste the text.',
        });
        return;
      }

      // Defense-in-depth PII scrubbing on extracted screenshot text
      const piiResult = maskPII(cleanExtracted);
      const instantPreCheck = runInstantPreCheck(cleanExtracted);

      const mergedRedFlags = Array.from(
        new Set([...aiResult.redFlags, ...instantPreCheck.matchedPhrases]),
      ).slice(0, 10);

      let finalVerdict = aiResult.verdict;
      let finalScore = aiResult.riskScore;
      if (instantPreCheck.hasCriticalThreat && finalVerdict === 'SAFE') {
        finalVerdict = 'SUSPICIOUS';
        finalScore = Math.max(finalScore, instantPreCheck.instantScore);
      }

      const userUid = req.user?.uid ?? null;
      if (req.user) {
        await db
          .insert(users)
          .values({
            uid: req.user.uid,
            email: req.user.email ?? '',
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { email: req.user.email ?? '' },
          });
      }

      let savedReportId: number | null = null;
      if (saveToDataset) {
        const inserted = await db
          .insert(scamReports)
          .values({
            maskedText: piiResult.maskedText,
            languageTag: aiResult.languageTag,
            verdict: finalVerdict,
            riskScore: finalScore,
            category: aiResult.category,
            redFlags: mergedRedFlags,
            malayalamExplanation: aiResult.malayalamExplanation,
            englishSummary: aiResult.englishSummary,
            piiMaskedCount: piiResult.maskedCount,
            sourceType: 'ocr',
            userUid,
          })
          .returning({ id: scamReports.id });
        savedReportId = inserted[0]?.id ?? null;
      }

      res.json({
        id: savedReportId,
        verdict: finalVerdict,
        riskScore: finalScore,
        category: aiResult.category,
        languageTag: aiResult.languageTag,
        redFlags: mergedRedFlags,
        malayalamExplanation: aiResult.malayalamExplanation,
        englishSummary: aiResult.englishSummary,
        maskedText: piiResult.maskedText,
        piiMaskedCount: piiResult.maskedCount,
        piiTypesDetected: piiResult.detectedTypes,
        instantPreCheck,
        sourceType: 'ocr',
        savedToDataset: Boolean(savedReportId),
      });
    } catch (error: unknown) {
      const errMessage =
        error instanceof Error ? error.message : 'Unable to analyze screenshot right now.';
      console.warn('Screenshot analysis error:', errMessage);
      const statusCode = errMessage.includes('GEMINI_API_KEY')
        ? 503
        : errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 502;
      res.status(statusCode).json({ error: errMessage });
    }
  });

  // 1a-2. Voice Recording Analysis Endpoint (for browsers without Web Speech API like Safari/iOS)
  app.post('/api/analyze-audio', optionalAuth, async (req: AuthRequest, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = checkRateLimit(`analyze-audio:${clientIp}`, 20, 60_000);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many voice scans. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
      });
      return;
    }

    const audioBase64 =
      typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    const baseMime = rawMime.split(';')[0].trim();
    const saveToDataset = req.body?.saveToDataset !== false;

    const allowedAudioMimes = new Set([
      'audio/webm',
      'audio/mp4',
      'audio/ogg',
      'audio/wav',
      'audio/mpeg',
      'audio/aac',
    ]);

    if (!audioBase64 || audioBase64.length < 100 || !allowedAudioMimes.has(baseMime)) {
      res.status(400).json({
        error: 'Please record a clear voice message first.',
      });
      return;
    }

    if (audioBase64.length > 3_500_000) {
      res.status(400).json({
        error: 'Voice recording is too long. Please keep it under 45 seconds.',
      });
      return;
    }

    try {
      await ensureSeeded();

      const aiResult = await analyzeAudioWithGemini(audioBase64, baseMime);
      const cleanTranscript = sanitizeUserText(
        aiResult.extractedText || aiResult.englishSummary || '',
      );

      if (cleanTranscript.length < 4) {
        res.status(400).json({
          error: 'Could not hear any speech clearly. Please speak closer to the microphone.',
        });
        return;
      }

      const piiResult = maskPII(cleanTranscript);
      const instantPreCheck = runInstantPreCheck(cleanTranscript);

      const mergedRedFlags = Array.from(
        new Set([...aiResult.redFlags, ...instantPreCheck.matchedPhrases]),
      ).slice(0, 10);

      let finalVerdict = aiResult.verdict;
      let finalScore = aiResult.riskScore;
      if (instantPreCheck.hasCriticalThreat && finalVerdict === 'SAFE') {
        finalVerdict = 'SUSPICIOUS';
        finalScore = Math.max(finalScore, instantPreCheck.instantScore);
      }

      const userUid = req.user?.uid ?? null;
      if (req.user) {
        await db
          .insert(users)
          .values({
            uid: req.user.uid,
            email: req.user.email ?? '',
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { email: req.user.email ?? '' },
          });
      }

      let savedReportId: number | null = null;
      if (saveToDataset) {
        const inserted = await db
          .insert(scamReports)
          .values({
            maskedText: piiResult.maskedText,
            languageTag: aiResult.languageTag,
            verdict: finalVerdict,
            riskScore: finalScore,
            category: aiResult.category,
            redFlags: mergedRedFlags,
            malayalamExplanation: aiResult.malayalamExplanation,
            englishSummary: aiResult.englishSummary,
            piiMaskedCount: piiResult.maskedCount,
            sourceType: 'voice',
            userUid,
          })
          .returning({ id: scamReports.id });
        savedReportId = inserted[0]?.id ?? null;
      }

      res.json({
        id: savedReportId,
        verdict: finalVerdict,
        riskScore: finalScore,
        category: aiResult.category,
        languageTag: aiResult.languageTag,
        redFlags: mergedRedFlags,
        malayalamExplanation: aiResult.malayalamExplanation,
        englishSummary: aiResult.englishSummary,
        maskedText: piiResult.maskedText,
        piiMaskedCount: piiResult.maskedCount,
        piiTypesDetected: piiResult.detectedTypes,
        instantPreCheck,
        sourceType: 'voice',
        savedToDataset: Boolean(savedReportId),
      });
    } catch (error: unknown) {
      const errMessage =
        error instanceof Error ? error.message : 'Unable to analyze voice recording right now.';
      console.warn('Voice analysis error:', errMessage);
      const statusCode = errMessage.includes('GEMINI_API_KEY')
        ? 503
        : errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 502;
      res.status(statusCode).json({ error: errMessage });
    }
  });

  // 1b. Neural Malayalam Text-to-Speech Endpoint (clear native Malayalam voice)
  app.post('/api/tts', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = checkRateLimit(`tts:${clientIp}`, 30, 60_000);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many audio requests. Please wait ${limit.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? sanitizeUserText(req.body.text) : '';
    if (!rawText || rawText.length < 3) {
      res.status(400).json({ error: 'Text is required for audio generation.' });
      return;
    }
    const safeText = maskPII(rawText.slice(0, 700)).maskedText;

    try {
      const audio = await generateMalayalamSpeechWav(safeText);
      res.json(audio);
    } catch (error) {
      console.error('TTS generation error:', error);
      res.status(502).json({
        error: 'Unable to generate Malayalam voice right now.',
      });
    }
  });

  // 1c. Authenticated Family Guardian Cloud Backup (Optional Sign-In)
  app.get('/api/guardian', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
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
        res.json({ guardian: null });
        return;
      }
      res.json({
        guardian: {
          name: row.guardianName,
          phone: row.guardianPhone,
        },
      });
    } catch (error) {
      console.warn('Failed to fetch guardian:', error instanceof Error ? error.message : String(error));
      res.status(500).json({ error: 'Unable to load saved guardian contact.' });
    }
  });

  app.put('/api/guardian', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const rawName = typeof req.body?.name === 'string' ? sanitizeUserText(req.body.name).slice(0, 40) : '';
      const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\D/g, '').slice(0, 15) : '';

      if (!rawName && !rawPhone) {
        await db
          .insert(users)
          .values({ uid, email, guardianName: null, guardianPhone: null })
          .onConflictDoUpdate({
            target: users.uid,
            set: { email, guardianName: null, guardianPhone: null },
          });
        res.json({ guardian: null });
        return;
      }

      if (rawName.length < 2 || rawPhone.length < 10) {
        res.status(400).json({ error: 'Valid guardian name and phone number are required.' });
        return;
      }

      await db
        .insert(users)
        .values({ uid, email, guardianName: rawName, guardianPhone: rawPhone })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email, guardianName: rawName, guardianPhone: rawPhone },
        });

      res.json({ guardian: { name: rawName, phone: rawPhone } });
    } catch (error) {
      console.warn('Failed to save guardian:', error instanceof Error ? error.message : String(error));
      res.status(500).json({ error: 'Unable to save guardian contact.' });
    }
  });

  // 2. Public Anonymized Dataset Explorer Endpoint
  app.get('/api/dataset', async (req, res) => {
    try {
      await ensureSeeded();
      const q =
        typeof req.query['q'] === 'string'
          ? sanitizeUserText(req.query['q']).slice(0, 100)
          : '';
      const category =
        typeof req.query['category'] === 'string' ? req.query['category'].trim() : '';
      const language =
        typeof req.query['language'] === 'string' ? req.query['language'].trim() : '';
      const verdict =
        typeof req.query['verdict'] === 'string' ? req.query['verdict'].trim() : '';
      const limit = Math.min(200, Math.max(1, Number(req.query['limit']) || 100));

      const allowedVerdicts = new Set(['SCAM', 'SUSPICIOUS', 'SAFE']);
      const allowedLanguages = new Set(['Manglish', 'Malayalam', 'Code-Mixed', 'English']);

      const conditions = [];
      if (category && category !== 'ALL' && category.length <= 40) {
        conditions.push(eq(scamReports.category, category));
      }
      if (language && language !== 'ALL' && allowedLanguages.has(language)) {
        conditions.push(eq(scamReports.languageTag, language));
      }
      if (verdict && verdict !== 'ALL' && allowedVerdicts.has(verdict)) {
        conditions.push(eq(scamReports.verdict, verdict));
      }
      if (q) {
        const pattern = `%${q}%`;
        conditions.push(
          or(
            ilike(scamReports.maskedText, pattern),
            ilike(scamReports.category, pattern),
            ilike(scamReports.malayalamExplanation, pattern),
            ilike(scamReports.englishSummary, pattern),
          ),
        );
      }

      const rows = await db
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
        .limit(limit);

      res.json({ reports: rows });
    } catch (error) {
      console.error('Failed to query dataset:', error);
      res.status(500).json({ error: 'Database query failed. Please try again later.' });
    }
  });

  // 3. Authenticated Personal Scan History (Optional Sign-In)
  app.get('/api/my-scans', requireAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const uid = req.user!.uid;
      const rows = await db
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
        .limit(50);

      res.json({ reports: rows });
    } catch (error) {
      console.error('Failed to query personal scans:', error);
      res.status(500).json({ error: 'Database query failed. Please try again later.' });
    }
  });

  // 4. Trending Scam Advisories (for /scam/[slug] programmatic SEO pages)
  app.get('/api/trending', async (_req, res) => {
    try {
      await ensureSeeded();
      const rows = await db
        .select()
        .from(trendingScams)
        .orderBy(desc(trendingScams.reportCount));
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      res.json({ scams: rows });
    } catch (error) {
      console.error('Failed to load trending scams:', error);
      res.status(500).json({ error: 'Database query failed. Please try again later.' });
    }
  });

  app.get('/api/trending/:slug', async (req, res) => {
    try {
      await ensureSeeded();
      const slug = req.params.slug;
      const rows = await db
        .select()
        .from(trendingScams)
        .where(eq(trendingScams.slug, slug))
        .limit(1);

      if (rows.length === 0) {
        res.status(404).json({ error: 'Scam advisory not found.' });
        return;
      }
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      res.json({ scam: rows[0] });
    } catch (error) {
      console.error('Failed to load scam advisory:', error);
      res.status(500).json({ error: 'Database query failed. Please try again later.' });
    }
  });

  // 5. Dynamic SEO Sitemap & Robots.txt
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('text/plain');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /dataset\n\nSitemap: ${baseUrl}/sitemap.xml\n`,
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = getBaseUrl(req);
    let slugs = INITIAL_TRENDING_SCAMS.map((s) => ({
      slug: s.slug,
      updatedAt: new Date().toISOString(),
    }));

    try {
      await ensureSeeded();
      const dbSlugs = await db
        .select({ slug: trendingScams.slug, updatedAt: trendingScams.updatedAt })
        .from(trendingScams);
      if (dbSlugs.length > 0) {
        slugs = dbSlugs.map((r) => ({
          slug: r.slug,
          updatedAt: r.updatedAt.toISOString(),
        }));
      }
    } catch {
      // Fallback to static advisory list if DB unavailable during crawl
    }

    const staticUrls = ['/', '/guide'];
    const urlsXml = [
      ...staticUrls.map(
        (u) => `  <url>
    <loc>${baseUrl}${u}</loc>
    <changefreq>daily</changefreq>
    <priority>${u === '/' ? '1.0' : '0.8'}</priority>
  </url>`,
      ),
      ...slugs.map(
        (s) => `  <url>
    <loc>${baseUrl}/scam/${s.slug}</loc>
    <lastmod>${s.updatedAt}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>`,
      ),
    ].join('\n');

    res.set('Cache-Control', 'public, max-age=1800');
    res.type('application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>`);
  });

  // Helper to inject per-route SEO tags on /, /guide, and /scam/:slug for Google & WhatsApp cards
  const injectSeoForRoute = async (html: string, reqPath: string, baseUrl: string) => {
    const cleanPath = reqPath.replace(/\/+$/, '') || '/';
    const ogImageUrl = `${baseUrl}/pwa-512x512.png`;

    const applyCommonSocialMeta = (doc: string, canonicalPath: string) =>
      doc
        .replace(
          /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
        )
        .replace(
          /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/,
          `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
        )
        .replace(
          '</head>',
          `<link rel="canonical" href="${escapeHtml(baseUrl + canonicalPath)}" />\n<meta property="og:url" content="${escapeHtml(baseUrl + canonicalPath)}" />\n</head>`,
        );

    if (cleanPath === '/') {
      return applyCommonSocialMeta(html, '/');
    }

    if (cleanPath === '/dataset') {
      const title = 'Kerala Manglish & Malayalam Scam Dataset – Suraksha AI';
      const desc =
        'Anonymized Kerala scam SMS, WhatsApp forwards, fake challans, and digital arrest transcripts.';
      return applyCommonSocialMeta(
        html
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
          .replace(
            /<meta[\s\S]*?name="robots"[\s\S]*?\/>/,
            '<meta name="robots" content="noindex, follow" />',
          )
          .replace(
            /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
            `<meta name="description" content="${escapeHtml(desc)}" />`,
          )
          .replace(
            /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
            `<meta property="og:title" content="${escapeHtml(title)}" />`,
          )
          .replace(
            /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
            `<meta property="og:description" content="${escapeHtml(desc)}" />`,
          ),
        '/dataset',
      );
    }

    if (cleanPath === '/guide') {
      const title = 'Kerala Senior Cyber Safety Guide & 1930 Helpline – Suraksha AI';
      const desc =
        'Essential cyber safety checklist for Kerala families: Digital Arrest myths, fake KSEB bills, .apk files, and the 1930 Golden Hour helpline.';
      return applyCommonSocialMeta(
        html
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
          .replace(
            /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
            `<meta name="description" content="${escapeHtml(desc)}" />`,
          )
          .replace(
            /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
            `<meta property="og:title" content="${escapeHtml(title)}" />`,
          )
          .replace(
            /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
            `<meta property="og:description" content="${escapeHtml(desc)}" />`,
          ),
        '/guide',
      );
    }

    const match = cleanPath.match(/^\/scam\/([a-z0-9-]+)$/i);
    if (!match) return applyCommonSocialMeta(html, cleanPath);
    const slug = match[1];
    let scam = INITIAL_TRENDING_SCAMS.find((s) => s.slug === slug);
    try {
      await ensureSeeded();
      const rows = await db
        .select()
        .from(trendingScams)
        .where(eq(trendingScams.slug, slug))
        .limit(1);
      if (rows[0]) {
        scam = {
          slug: rows[0].slug,
          titleEn: rows[0].titleEn,
          titleMl: rows[0].titleMl,
          category: rows[0].category,
          severity: rows[0].severity as 'CRITICAL' | 'HIGH' | 'MODERATE',
          summaryEn: rows[0].summaryEn,
          summaryMl: rows[0].summaryMl,
          sampleMessage: rows[0].sampleMessage,
          safetyStepsMl: rows[0].safetyStepsMl,
          safetyStepsEn: rows[0].safetyStepsEn,
          faqItems: rows[0].faqItems,
          reportCount: rows[0].reportCount,
        };
      }
    } catch {
      // keep initial seed fallback
    }
    if (!scam) return applyCommonSocialMeta(html, cleanPath);

    const fullTitle = `${scam.titleEn} | ${scam.titleMl} – Suraksha AI`;
    const desc = `${scam.summaryEn} ${scam.summaryMl}`.slice(0, 158);
    const faqJsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: scam.faqItems.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });

    return applyCommonSocialMeta(
      html
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(fullTitle)}</title>`)
        .replace(
          /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
          `<meta name="description" content="${escapeHtml(desc)}" />`,
        )
        .replace(
          /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`,
        )
        .replace(
          /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:description" content="${escapeHtml(desc)}" />`,
        )
        .replace(
          '</head>',
          `<script type="application/ld+json">${faqJsonLd}</script>\n</head>`,
        ),
      `/scam/${scam.slug}`,
    );
  };

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: PORT,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: process.env['DISABLE_HMR'] === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    const handleDevHtml = async (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        template = await injectSeoForRoute(template, req.path, getBaseUrl(req));
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    };

    app.get(['/', '/dataset', '/guide', '/scam/:slug'], handleDevHtml);

    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      await handleDevHtml(req, res, next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      let html = fs.readFileSync(indexPath, 'utf-8');
      html = await injectSeoForRoute(html, req.path, getBaseUrl(req));
      res.status(200).set({ 'Content-Type': 'text/html' }).send(html);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Suraksha AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
