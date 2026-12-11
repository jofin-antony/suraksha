import type { AnalysisResponse } from '../types/scam.ts';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      currentY += lineHeight;
      linesDrawn += 1;
      line = words[i];
      if (linesDrawn >= maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        const truncated =
          remaining.length > 48 ? `${remaining.slice(0, 45)}...` : remaining;
        ctx.fillText(truncated, x, currentY);
        return currentY + lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export function generateWarningCardDataUrl(
  result: AnalysisResponse,
  siteOrigin: string,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const palette =
    result.verdict === 'SCAM'
      ? {
          bg: '#FEF2F2',
          banner: '#B91C1C',
          accent: '#DC2626',
          verdictEn: 'DANGER — SCAM ALERT',
          verdictMl: 'മുന്നറിയിപ്പ് — ഇത് തട്ടിപ്പാണ്!',
        }
      : result.verdict === 'SUSPICIOUS'
        ? {
            bg: '#FFFBEB',
            banner: '#B45309',
            accent: '#D97706',
            verdictEn: 'CAUTION — SUSPICIOUS MESSAGE',
            verdictMl: 'ജാഗ്രത — സംശയാസ്പദമായ സന്ദേശം',
          }
        : {
            bg: '#F0FDF4',
            banner: '#15803D',
            accent: '#16A34A',
            verdictEn: 'LIKELY SAFE',
            verdictMl: 'സുരക്ഷിതമാണെന്ന് തോന്നുന്നു',
          };

  // Background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, 1080, 1080);

  // Outer frame
  ctx.strokeStyle = palette.banner;
  ctx.lineWidth = 14;
  ctx.strokeRect(28, 28, 1024, 1024);

  // Top Header Banner
  ctx.fillStyle = palette.banner;
  ctx.fillRect(28, 28, 1024, 210);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SURAKSHA AI (സുരക്ഷ AI) · KERALA FAMILY ALERT', 76, 92);

  ctx.font = '800 46px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText(palette.verdictMl, 76, 158);

  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${palette.verdictEn} · Risk ${result.riskScore}/100 · ${result.category}`,
    76,
    208,
  );

  // Malayalam Explanation Section
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 30px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText('എന്തുകൊണ്ട് ശ്രദ്ധിക്കണം (Why to be careful):', 76, 310);

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 32px "Noto Sans Malayalam", "Plus Jakarta Sans", sans-serif';
  let nextY = wrapText(ctx, result.malayalamExplanation, 76, 365, 928, 48, 5);

  // Masked Sample Box
  nextY = Math.max(nextY + 26, 610);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(76, nextY, 928, 185);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.strokeRect(76, nextY, 928, 185);

  ctx.fillStyle = '#475569';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CHECKED MESSAGE (PERSONAL DETAILS MASKED):', 102, nextY + 42);

  ctx.fillStyle = '#0F172A';
  ctx.font = '500 24px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  wrapText(ctx, result.maskedText, 102, nextY + 84, 876, 36, 3);

  // Emergency Helpline Bar
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(28, 860, 1024, 118);

  ctx.fillStyle = '#FCD34D';
  ctx.font = '800 34px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText('CYBER FRAUD HELPLINE: CALL 1930 · cybercrime.gov.in', 76, 916);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 24px "Plus Jakarta Sans", "Noto Sans Malayalam", sans-serif';
  ctx.fillText('പണം നഷ്ടപ്പെട്ടാൽ ഉടൻ 1930-ൽ വിളിക്കുക · Family WhatsApp Alert', 76, 956);

  // Watermark Footer
  ctx.fillStyle = '#334155';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  const cleanOrigin = siteOrigin.replace(/^https?:\/\//, '');
  ctx.fillText(`Verified via Suraksha AI · ${cleanOrigin}`, 76, 1024);

  return canvas.toDataURL('image/png');
}

export function buildWhatsAppShareText(
  result: AnalysisResponse,
  siteOrigin: string,
): string {
  const verdictLabel =
    result.verdict === 'SCAM'
      ? '🚨 *മുന്നറിയിപ്പ്: ഇത് തട്ടിപ്പാണ് (SCAM ALERT)*'
      : result.verdict === 'SUSPICIOUS'
        ? '⚠️ *ജാഗ്രത: സംശയാസ്പദമായ സന്ദേശം (SUSPICIOUS)*'
        : '✅ *സുരക്ഷിതം (LIKELY SAFE)*';

  return [
    verdictLabel,
    `വിഭാഗം: ${result.category} (Risk: ${result.riskScore}/100)`,
    '',
    result.malayalamExplanation,
    '',
    '📞 സംശയമോ പണം നഷ്ടപ്പെടലോ ഉണ്ടെങ്കിൽ ഉടൻ *1930* (National Cyber Helpline) വിളിക്കുക അല്ലെങ്കിൽ cybercrime.gov.in സന്ദർശിക്കുക.',
    '',
    `കുടുംബാംഗങ്ങൾക്ക് അയച്ചു കൊടുക്കുക · Check messages free: ${siteOrigin}`,
  ].join('\n');
}
