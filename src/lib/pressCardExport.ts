import type { FinalOutcome, Locale } from '@shared/types';
import { DICTIONARIES } from '@shared/i18n';
import { apiUrl } from './socket';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src.startsWith('/api/') ? apiUrl(src) : src;
  });
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/**
 * Generates a high-DPI Warm Light Series A Press Release card as a PNG
 * completely client-side (zero external services or assets) and triggers a download.
 */
export async function exportPressReleaseCardPng(
  outcome: FinalOutcome,
  locale: Locale,
): Promise<void> {
  const t = DICTIONARIES[locale];
  const archetype = t.final.archetypes[outcome.archetype];

  const width = 1200;
  const height = 840;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  const sans = '"Pretendard", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const mono = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';

  // 1. Warm Light Canvas Background
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  // Subtle warm champagne radial glow top-right
  const glow = ctx.createRadialGradient(width * 0.85, 60, 40, width * 0.85, 60, 560);
  glow.addColorStop(0, 'rgba(217, 107, 67, 0.10)');
  glow.addColorStop(0.55, 'rgba(200, 150, 62, 0.06)');
  glow.addColorStop(1, 'rgba(250, 248, 245, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // 2. Outer Ceramic Card
  const pad = 44;
  drawRoundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 150, 62, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3. Header Section
  const innerX = pad + 44;
  const innerW = width - (pad + 44) * 2;
  let y = pad + 44;

  ctx.fillStyle = '#A87B2D';
  ctx.font = `700 15px ${sans}`;
  ctx.fillText(t.final.pressReleaseHeader.toUpperCase(), innerX, y + 14);

  ctx.fillStyle = '#1C1917';
  ctx.font = `800 44px ${sans}`;
  ctx.fillText(truncateText(ctx, outcome.winningStartup.name, innerW - 200), innerX, y + 66);

  ctx.fillStyle = '#6E675F';
  ctx.font = `500 17px ${sans}`;
  const subLine = outcome.winningStartup.tagline || t.final.seriesABanner;
  ctx.fillText(truncateText(ctx, subLine, innerW - 200), innerX, y + 98);

  // Startup logo top-right
  const logoBoxW = 160;
  const logoBoxH = 114;
  const logoBoxX = innerX + innerW - logoBoxW;
  const logoBoxY = y - 4;
  drawRoundedRect(ctx, logoBoxX, logoBoxY, logoBoxW, logoBoxH, 16);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 25, 23, 0.09)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const logoImg = await loadImage(outcome.winningStartup.logoDataUrl);
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, logoBoxX + 6, logoBoxY + 6, logoBoxW - 12, logoBoxH - 12, 12);
    ctx.clip();
    const imgRatio = logoImg.width / Math.max(1, logoImg.height);
    const boxRatio = (logoBoxW - 12) / (logoBoxH - 12);
    let drawW = logoBoxW - 12;
    let drawH = logoBoxH - 12;
    if (imgRatio > boxRatio) {
      drawH = drawW / imgRatio;
    } else {
      drawW = drawH * imgRatio;
    }
    const dx = logoBoxX + (logoBoxW - drawW) / 2;
    const dy = logoBoxY + (logoBoxH - drawH) / 2;
    ctx.drawImage(logoImg, dx, dy, drawW, drawH);
    ctx.restore();
  }

  // Divider
  y += 126;
  ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();

  // 4. Primary 3 Governance Cards (CEO / Founder / Chairman)
  y += 28;
  const gap = 20;
  const col3W = (innerW - gap * 2) / 3;
  const cardH = 128;

  // CEO Card (Terracotta)
  drawRoundedRect(ctx, innerX, y, col3W, cardH, 18);
  ctx.fillStyle = '#D96B43';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = `700 14px ${sans}`;
  ctx.fillText(truncateText(ctx, t.final.appointedCeo(outcome.winningStartup.name), col3W - 44), innerX + 22, y + 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 30px ${sans}`;
  ctx.fillText(truncateText(ctx, outcome.ceoName, col3W - 44), innerX + 22, y + 84);
  const topTally = outcome.ceoTally[0];
  if (topTally) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = `700 14px ${mono}`;
    ctx.fillText(`${topTally.votesPercent.toFixed(1)}% EQUITY VOTE`, innerX + 22, y + 110);
  }

  // Founder Card
  const col2X = innerX + col3W + gap;
  drawRoundedRect(ctx, col2X, y, col3W, cardH, 18);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#D96B43';
  ctx.font = `700 14px ${sans}`;
  ctx.fillText(t.final.originalFounder, col2X + 22, y + 36);
  ctx.fillStyle = '#1C1917';
  ctx.font = `800 30px ${sans}`;
  ctx.fillText(truncateText(ctx, outcome.founderName, col3W - 44), col2X + 22, y + 84);
  ctx.fillStyle = '#6E675F';
  ctx.font = `600 14px ${mono}`;
  ctx.fillText(`${outcome.winningStartup.totalScore.toFixed(1)} PTS`, col2X + 22, y + 110);

  // Chairman Card
  const col3X = innerX + (col3W + gap) * 2;
  drawRoundedRect(ctx, col3X, y, col3W, cardH, 18);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 150, 62, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#A87B2D';
  ctx.font = `700 14px ${sans}`;
  ctx.fillText(t.final.boardChairman, col3X + 22, y + 36);
  ctx.fillStyle = '#1C1917';
  ctx.font = `800 30px ${sans}`;
  ctx.fillText(truncateText(ctx, outcome.chairmanName, col3W - 44), col3X + 22, y + 84);
  const chairRow = outcome.capTable.find((c) => c.isChairman);
  if (chairRow) {
    ctx.fillStyle = '#A87B2D';
    ctx.font = `700 14px ${mono}`;
    ctx.fillText(`${chairRow.equityPercent.toFixed(1)}% STAKE`, col3X + 22, y + 110);
  }

  // 5. Governance Archetype Banner
  y += cardH + 22;
  const archH = 122;
  drawRoundedRect(ctx, innerX, y, innerW, archH, 18);
  ctx.fillStyle = '#FAF3E6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 150, 62, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#A87B2D';
  ctx.font = `700 14px ${sans}`;
  ctx.fillText(`★ ${archetype.benchmark}`, innerX + 26, y + 34);

  ctx.fillStyle = '#1C1917';
  ctx.font = `800 28px ${sans}`;
  ctx.fillText(truncateText(ctx, archetype.title, innerW - 52), innerX + 26, y + 72);

  ctx.fillStyle = '#6E675F';
  ctx.font = `600 16px ${sans}`;
  ctx.fillText(truncateText(ctx, archetype.tagline, innerW - 52), innerX + 26, y + 102);

  // 6. Special Roles & Category Awards Row (2x2 compact grid)
  y += archH + 22;
  const col2W = (innerW - gap) / 2;
  const subH = 82;

  const drawSubCard = (
    cx: number,
    cy: number,
    label: string,
    title: string,
    meta: string,
    accent: string,
  ) => {
    drawRoundedRect(ctx, cx, cy, col2W, subH, 14);
    ctx.fillStyle = '#FAF8F5';
    ctx.fill();
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = `700 13px ${sans}`;
    ctx.fillText(truncateText(ctx, label, col2W - 36), cx + 18, cy + 26);

    ctx.fillStyle = '#1C1917';
    ctx.font = `800 20px ${sans}`;
    ctx.fillText(truncateText(ctx, title, col2W - 36), cx + 18, cy + 54);

    ctx.fillStyle = '#6E675F';
    ctx.font = `600 12px ${sans}`;
    ctx.fillText(truncateText(ctx, meta, col2W - 36), cx + 18, cy + 72);
  };

  if (outcome.mentor) {
    drawSubCard(
      innerX,
      y,
      t.final.mentorTitle,
      outcome.mentor.playerName,
      t.final.mentorGiftNote,
      '#D96B43',
    );
  }
  if (outcome.auditor) {
    drawSubCard(
      innerX + col2W + gap,
      y,
      t.final.auditorTitle,
      outcome.auditor.playerName,
      t.final.auditorMissionNote,
      '#595249',
    );
  }

  y += subH + 14;
  if (outcome.brandWinner) {
    drawSubCard(
      innerX,
      y,
      t.final.brandWinnerTitle,
      `${outcome.brandWinner.startupName} · ${outcome.brandWinner.founderName}`,
      `${outcome.brandWinner.score.toFixed(1)} PTS`,
      '#D96B43',
    );
  }
  if (outcome.pitchWinner) {
    drawSubCard(
      innerX + col2W + gap,
      y,
      t.final.pitchWinnerTitle,
      `${outcome.pitchWinner.startupName} · ${outcome.pitchWinner.founderName}`,
      `${outcome.pitchWinner.score.toFixed(1)} PTS`,
      '#A87B2D',
    );
  }

  // 7. Footer
  const footerY = height - pad - 24;
  ctx.fillStyle = '#6E675F';
  ctx.font = `600 13px ${sans}`;
  ctx.fillText(`${t.appName} · ${t.appSubtitle}`, innerX, footerY);

  const dateStr = new Date().toISOString().slice(0, 10);
  ctx.font = `600 13px ${mono}`;
  const dateW = ctx.measureText(dateStr).width;
  ctx.fillText(dateStr, innerX + innerW - dateW, footerY);

  // Trigger download
  const safeName = outcome.winningStartup.name
    .toLowerCase()
    .replace(/[^a-z0-9가-힣_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const link = document.createElement('a');
  link.download = `bridge-of-angels-${safeName || 'series-a'}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
