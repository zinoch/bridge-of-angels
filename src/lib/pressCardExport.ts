import type {
  FinalOutcome,
  GuessHighlights,
  GuessLeaderboardEntry,
  Locale,
} from '@shared/types';
import { DICTIONARIES } from '@shared/i18n';
import { apiUrl } from './socket';

export interface FullSessionReportInput {
  outcome: FinalOutcome;
  guessHighlights: GuessHighlights | null;
  guessLeaderboard: GuessLeaderboardEntry[];
  roomCode: string;
  roundNumber: number;
  totalPlayers: number;
}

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

function drawLogoInBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (!img) return;
  const pad = 6;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  ctx.save();
  drawRoundedRect(ctx, x + pad, y + pad, innerW, innerH, Math.max(4, radius - 3));
  ctx.clip();
  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = innerW / Math.max(1, innerH);
  let drawW = innerW;
  let drawH = innerH;
  if (imgRatio > boxRatio) {
    drawH = drawW / imgRatio;
  } else {
    drawW = drawH * imgRatio;
  }
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

/**
 * Generates a full-session Warm Light Archive Report PNG containing:
 * - Executive Summary (Winner, CEO, Founder, Chairman, Mentor, Auditor, Archetype)
 * - Fun Stats & Superlatives (Master of Stealth, Open Book, Funniest Mix-Up, Sharpest Scout,
 *   Biggest Demo Day Climber, Boardroom Drama)
 * - Complete Candidate Brand Gallery (ALL 3-15 hand-drawn logos, founders, taglines & scores)
 * - Full Board Cap Table (100.0%) & CEO Election Roll Call
 */
export async function exportFullSessionReportPng(
  input: FullSessionReportInput,
  locale: Locale,
): Promise<void> {
  const { outcome, guessHighlights, guessLeaderboard, roomCode, roundNumber, totalPlayers } = input;
  const t = DICTIONARIES[locale];
  const isKo = locale === 'ko';
  const archetype = t.final.archetypes[outcome.archetype];

  const rankings = outcome.startupRankings;
  const loadedLogos = await Promise.all(rankings.map((st) => loadImage(st.logoDataUrl)));

  // Build fun superlatives & stats
  interface FunStatCard {
    eyebrow: string;
    headline: string;
    detail: string;
    accent: string;
  }
  const funStats: FunStatCard[] = [];

  if (guessHighlights?.masterOfDisguise) {
    const m = guessHighlights.masterOfDisguise;
    funStats.push({
      eyebrow: t.guess.highlights.masterOfDisguise,
      headline: `${m.startupName} · ${m.ownerLabel}`,
      detail: t.guess.highlights.spottedRatio(m.correctGuessCount, m.totalGuessers),
      accent: '#B84B24',
    });
  }
  if (guessHighlights?.mostTransparent) {
    const tr = guessHighlights.mostTransparent;
    funStats.push({
      eyebrow: t.guess.highlights.mostTransparent,
      headline: `${tr.startupName} · ${tr.ownerLabel}`,
      detail: t.guess.highlights.spottedRatio(tr.correctGuessCount, tr.totalGuessers),
      accent: '#8A631C',
    });
  }
  if (guessHighlights?.funniestMixup) {
    const mx = guessHighlights.funniestMixup;
    funStats.push({
      eyebrow: t.guess.highlights.funniestMixup,
      headline: `${mx.startupName} (${mx.ownerLabel})`,
      detail: t.guess.highlights.mixupDesc(mx.mistakenForName, mx.votesCount),
      accent: '#B84B24',
    });
  }
  if (guessLeaderboard.length > 0) {
    const topScout = guessLeaderboard[0];
    funStats.push({
      eyebrow: isKo ? '최고의 실사 탐정 (1위)' : 'Sharpest Diligence Scout',
      headline: topScout.playerName,
      detail: isKo
        ? `적중률 ${topScout.accuracyPercent.toFixed(0)}% (${topScout.correctCount}/${topScout.totalTargets} 적중)`
        : `${topScout.accuracyPercent.toFixed(0)}% accuracy (${topScout.correctCount}/${topScout.totalTargets} spotted)`,
      accent: '#1F5C3E',
    });
  }

  // Biggest Demo Day Climber (Brand rank -> Pitch rank)
  if (rankings.length >= 2) {
    const byBrand = [...rankings].sort((a, b) => b.brandScore - a.brandScore);
    const byPitch = [...rankings].sort((a, b) => b.pitchScore - a.pitchScore);
    const brandRankMap = new Map(byBrand.map((s, idx) => [s.startupId, idx + 1]));
    const pitchRankMap = new Map(byPitch.map((s, idx) => [s.startupId, idx + 1]));
    let bestJump = 0;
    let climber: (typeof rankings)[number] | null = null;
    for (const st of rankings) {
      const jump = (brandRankMap.get(st.startupId) ?? 0) - (pitchRankMap.get(st.startupId) ?? 0);
      if (jump > bestJump) {
        bestJump = jump;
        climber = st;
      }
    }
    if (climber && bestJump > 0) {
      const bRank = brandRankMap.get(climber.startupId) ?? 1;
      const pRank = pitchRankMap.get(climber.startupId) ?? 1;
      funStats.push({
        eyebrow: isKo ? '데모데이 피치 대역전상' : 'Biggest Demo Day Climber',
        headline: `${climber.name} · ${climber.founderName}`,
        detail: isKo
          ? `브랜드 #${bRank} → 피치 #${pRank} (+${bestJump}계단 급상승!)`
          : `Brand #${bRank} → Pitch #${pRank} (+${bestJump} spots on stage!)`,
        accent: '#8A631C',
      });
    } else if (outcome.pitchWinner) {
      funStats.push({
        eyebrow: t.final.pitchWinnerTitle,
        headline: `${outcome.pitchWinner.startupName} · ${outcome.pitchWinner.founderName}`,
        detail: `${outcome.pitchWinner.score.toFixed(1)} PTS`,
        accent: '#8A631C',
      });
    }
  }

  // Boardroom Drama stat
  const topCeo = outcome.ceoTally[0];
  const runnerUp = outcome.ceoTally[1];
  if (topCeo) {
    funStats.push({
      eyebrow: isKo ? '이사회 개표 드라마' : 'Boardroom Vote Drama',
      headline: `${outcome.ceoName} (${topCeo.votesPercent.toFixed(1)}%)`,
      detail: outcome.tieBrokenByChairman
        ? isKo
          ? `동률 초접전! 의장(${outcome.chairmanName}) 캐스팅보트로 결정`
          : `Deadlock broken by Chairman ${outcome.chairmanName}'s casting vote!`
        : runnerUp
          ? isKo
            ? `2위 ${runnerUp.candidateName} (${runnerUp.votesPercent.toFixed(1)}%)와 ${(topCeo.votesPercent - runnerUp.votesPercent).toFixed(1)}%p 차`
            : `Edged out ${runnerUp.candidateName} (${runnerUp.votesPercent.toFixed(1)}%) by ${(topCeo.votesPercent - runnerUp.votesPercent).toFixed(1)}%`
          : isKo
            ? `${topCeo.voterCount}명의 이사회원 만장일치 선임!`
            : `Unanimous backing from ${topCeo.voterCount} Board members!`,
      accent: '#B84B24',
    });
  }

  // Layout geometry calculations (1200px wide, dynamic height)
  const width = 1200;
  const outerPad = 40;
  const innerX = outerPad + 40;
  const innerW = width - innerX * 2;
  const gap = 18;

  const headerH = 216;
  const statsRows = Math.ceil(funStats.length / 2);
  const statCardH = 88;
  const statsSectionH = funStats.length > 0 ? 44 + statsRows * statCardH + Math.max(0, statsRows - 1) * 14 + 28 : 0;

  const galleryCols = 3;
  const galleryRows = Math.max(1, Math.ceil(rankings.length / galleryCols));
  const galleryCardH = 216;
  const gallerySectionH = 44 + galleryRows * galleryCardH + Math.max(0, galleryRows - 1) * gap + 28;

  const capRows = outcome.capTable.length;
  const tallyRows = Math.max(1, outcome.ceoTally.length);
  const tableRowH = 34;
  const tallyRowH = 58;
  const tablesBodyH = Math.max(capRows * tableRowH + 28, tallyRows * tallyRowH + 28);
  const tablesSectionH = 44 + tablesBodyH + 24;

  const footerH = 46;
  const totalHeight = outerPad * 2 + 36 + headerH + statsSectionH + gallerySectionH + tablesSectionH + footerH;

  // Guard iOS Safari max canvas area (~16.7M px) while keeping crisp Retina output
  const scale = totalHeight > 2700 ? 1.5 : 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(totalHeight * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  const sans = '"Pretendard", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const mono = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';

  // 1. Warm Light Backdrop
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, totalHeight);

  const glow = ctx.createRadialGradient(width * 0.85, 80, 40, width * 0.85, 80, 620);
  glow.addColorStop(0, 'rgba(192, 77, 36, 0.09)');
  glow.addColorStop(0.55, 'rgba(200, 150, 62, 0.06)');
  glow.addColorStop(1, 'rgba(250, 248, 245, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, totalHeight);

  // 2. Outer Ceramic Sheet
  drawRoundedRect(ctx, outerPad, outerPad, width - outerPad * 2, totalHeight - outerPad * 2, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 150, 62, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  let y = outerPad + 36;
  const dateStr = new Date().toISOString().slice(0, 10);

  // 3. Header & Executive Summary
  ctx.fillStyle = '#8A631C';
  ctx.font = `700 14px ${sans}`;
  ctx.fillText(
    isKo ? 'BRIDGE OF ANGELS · 전체 게임 아카이브 리포트' : 'BRIDGE OF ANGELS · FULL SESSION ARCHIVE REPORT',
    innerX,
    y + 14,
  );

  const metaRight = `FUND #${roundNumber} · ${roomCode} · ${totalPlayers} ${isKo ? '명 참여' : 'ANGELS'} · ${dateStr}`;
  ctx.fillStyle = '#5E5850';
  ctx.font = `600 13px ${mono}`;
  ctx.fillText(metaRight, innerX + innerW - ctx.measureText(metaRight).width, y + 14);

  ctx.fillStyle = '#1C1917';
  ctx.font = `800 38px ${sans}`;
  ctx.fillText(truncateText(ctx, outcome.winningStartup.name, innerW - 220), innerX, y + 60);

  ctx.fillStyle = '#B84B24';
  ctx.font = `700 15px ${sans}`;
  ctx.fillText(
    truncateText(ctx, `★ ${archetype.title} — ${archetype.tagline}`, innerW - 220),
    innerX,
    y + 88,
  );

  // Winner logo top-right
  const winnerIdx = rankings.findIndex((r) => r.startupId === outcome.winningStartup.startupId);
  const winnerImg = winnerIdx >= 0 ? loadedLogos[winnerIdx] : await loadImage(outcome.winningStartup.logoDataUrl);
  drawLogoInBox(ctx, winnerImg, innerX + innerW - 148, y + 22, 148, 96, 14);

  // Executive Roles Strip (5 concise pills)
  const roleChips: Array<{ label: string; value: string; bg: string; fg: string; labelColor: string }> = [
    {
      label: 'CEO',
      value: outcome.ceoName,
      bg: '#C04D24',
      fg: '#FFFFFF',
      labelColor: 'rgba(255,255,255,0.85)',
    },
    {
      label: isKo ? '파운더' : 'Founder',
      value: outcome.founderName,
      bg: '#FAF8F5',
      fg: '#1C1917',
      labelColor: '#B84B24',
    },
    {
      label: isKo ? '의장' : 'Chairman',
      value: outcome.chairmanName,
      bg: '#FAF3E6',
      fg: '#1C1917',
      labelColor: '#8A631C',
    },
  ];
  if (outcome.mentor) {
    roleChips.push({
      label: isKo ? '멘토' : 'Mentor',
      value: outcome.mentor.playerName,
      bg: '#FAF8F5',
      fg: '#1C1917',
      labelColor: '#B84B24',
    });
  }
  if (outcome.auditor) {
    roleChips.push({
      label: isKo ? '감사' : 'Auditor',
      value: outcome.auditor.playerName,
      bg: '#FAF8F5',
      fg: '#1C1917',
      labelColor: '#5E5850',
    });
  }

  const chipGap = 12;
  const chipW = (innerW - chipGap * (roleChips.length - 1)) / roleChips.length;
  const chipY = y + 132;
  roleChips.forEach((chip, i) => {
    const cx = innerX + i * (chipW + chipGap);
    drawRoundedRect(ctx, cx, chipY, chipW, 62, 14);
    ctx.fillStyle = chip.bg;
    ctx.fill();
    if (chip.bg !== '#C04D24') {
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.09)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.fillStyle = chip.labelColor;
    ctx.font = `700 11px ${sans}`;
    ctx.fillText(chip.label.toUpperCase(), cx + 14, chipY + 22);
    ctx.fillStyle = chip.fg;
    ctx.font = `800 18px ${sans}`;
    ctx.fillText(truncateText(ctx, chip.value, chipW - 28), cx + 14, chipY + 48);
  });

  y += headerH;

  // Divider helper
  const drawSectionHeading = (title: string, subtitle?: string) => {
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(innerX, y);
    ctx.lineTo(innerX + innerW, y);
    ctx.stroke();
    y += 28;

    ctx.fillStyle = '#1C1917';
    ctx.font = `800 19px ${sans}`;
    ctx.fillText(title, innerX, y);
    if (subtitle) {
      ctx.fillStyle = '#5E5850';
      ctx.font = `600 12.5px ${sans}`;
      ctx.fillText(subtitle, innerX + innerW - ctx.measureText(subtitle).width, y);
    }
    y += 16;
  };

  // 4. Fun Stats & Superlatives Section
  if (funStats.length > 0) {
    drawSectionHeading(
      isKo ? '보드룸 재미 스탯 & 하이라이트' : 'Boardroom Fun Stats & Superlatives',
      isKo ? '실사 추리 · 피치 역전 · 이사회 개표 기록' : 'Due diligence · Demo Day jumps · Vote drama',
    );
    const col2W = (innerW - 14) / 2;
    funStats.forEach((stat, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const sx = innerX + col * (col2W + 14);
      const sy = y + row * (statCardH + 14);
      drawRoundedRect(ctx, sx, sy, col2W, statCardH, 14);
      ctx.fillStyle = '#FAF8F5';
      ctx.fill();
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = stat.accent;
      ctx.font = `700 12px ${sans}`;
      ctx.fillText(truncateText(ctx, stat.eyebrow, col2W - 32), sx + 16, sy + 24);

      ctx.fillStyle = '#1C1917';
      ctx.font = `800 18px ${sans}`;
      ctx.fillText(truncateText(ctx, stat.headline, col2W - 32), sx + 16, sy + 50);

      ctx.fillStyle = '#5E5850';
      ctx.font = `600 12.5px ${sans}`;
      ctx.fillText(truncateText(ctx, stat.detail, col2W - 32), sx + 16, sy + 72);
    });
    y += statsRows * statCardH + Math.max(0, statsRows - 1) * 14 + 28;
  }

  // 5. All Candidate Startups & Logos Gallery
  drawSectionHeading(
    isKo ? `전체 후보 스타트업 & 로고 아카이브 (${rankings.length})` : `All Candidate Startups & Logos (${rankings.length})`,
    isKo ? '브랜드(B) + 피치(P) 합산 순위' : 'Ranked by Brand (B) + Pitch (P) total',
  );

  const cardW = (innerW - gap * (galleryCols - 1)) / galleryCols;
  rankings.forEach((st, idx) => {
    const col = idx % galleryCols;
    const row = Math.floor(idx / galleryCols);
    const cx = innerX + col * (cardW + gap);
    const cy = y + row * (galleryCardH + gap);

    drawRoundedRect(ctx, cx, cy, cardW, galleryCardH, 16);
    ctx.fillStyle = idx === 0 ? '#FFFDF8' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? 'rgba(200, 150, 62, 0.55)' : 'rgba(28, 25, 23, 0.1)';
    ctx.lineWidth = idx === 0 ? 1.8 : 1.2;
    ctx.stroke();

    // Logo area
    const logoH = 104;
    drawLogoInBox(ctx, loadedLogos[idx] ?? null, cx + 12, cy + 12, cardW - 24, logoH, 12);

    // Rank pill overlaid neatly top-left of logo frame
    const rankBg =
      idx === 0 ? '#C8963E' : idx === 1 ? '#1C1917' : idx === 2 ? '#C04D24' : '#EBE6DC';
    const rankFg = idx === 0 || idx >= 3 ? '#1C1917' : '#FFFFFF';
    drawRoundedRect(ctx, cx + 20, cy + 20, 42, 24, 8);
    ctx.fillStyle = rankBg;
    ctx.fill();
    ctx.fillStyle = rankFg;
    ctx.font = `700 12px ${mono}`;
    const rText = `#${idx + 1}`;
    ctx.fillText(rText, cx + 20 + (42 - ctx.measureText(rText).width) / 2, cy + 36);

    // Brand name
    ctx.fillStyle = '#1C1917';
    ctx.font = `800 16px ${sans}`;
    ctx.fillText(truncateText(ctx, st.name, cardW - 28), cx + 14, cy + 138);

    // Founder & sector
    const sectorName = t.sectors[st.sector] ?? st.sector;
    ctx.fillStyle = '#5E5850';
    ctx.font = `600 12px ${sans}`;
    ctx.fillText(
      truncateText(ctx, `${st.founderName} · ${sectorName}`, cardW - 28),
      cx + 14,
      cy + 157,
    );

    // Tagline (if present)
    if (st.tagline) {
      ctx.fillStyle = '#6E675F';
      ctx.font = `500 11px ${sans}`;
      ctx.fillText(truncateText(ctx, `“${st.tagline}”`, cardW - 28), cx + 14, cy + 175);
    }

    // Score footer strip
    ctx.fillStyle = '#8A631C';
    ctx.font = `700 11.5px ${mono}`;
    ctx.fillText(
      `B ${st.brandScore.toFixed(0)}  ·  P ${st.pitchScore.toFixed(0)}`,
      cx + 14,
      cy + 199,
    );
    const totStr = `${st.totalScore.toFixed(1)} PTS`;
    ctx.fillStyle = idx === 0 ? '#B84B24' : '#1C1917';
    ctx.fillText(totStr, cx + cardW - 14 - ctx.measureText(totStr).width, cy + 199);
  });

  y += galleryRows * galleryCardH + Math.max(0, galleryRows - 1) * gap + 28;

  // 6. Cap Table & CEO Vote Roll Call (Side-by-Side)
  drawSectionHeading(
    isKo ? '이사회 지분표 (100.0%) & CEO 개표 결과' : 'Board Cap Table (100.0%) & CEO Vote Roll Call',
    isKo ? '안목 지수 기반 의결권 배분' : 'Equity-weighted final tally',
  );

  const halfW = (innerW - gap) / 2;
  // Left: Cap Table
  drawRoundedRect(ctx, innerX, y, halfW, tablesBodyH, 16);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const maxEq = Math.max(1, ...outcome.capTable.map((c) => c.equityPercent));
  outcome.capTable.forEach((entry, idx) => {
    const ry = y + 26 + idx * tableRowH;
    ctx.fillStyle = entry.isChairman ? '#8A631C' : '#5E5850';
    ctx.font = `700 12px ${mono}`;
    ctx.fillText(`#${entry.boardRank}`, innerX + 16, ry);

    const badges: string[] = [];
    if (entry.isChairman) badges.push(isKo ? '의장' : 'Chair');
    if (entry.isFounder) badges.push(isKo ? '파운더' : 'Founder');
    if (entry.playerId === outcome.ceoId) badges.push('CEO');
    const displayName = badges.length > 0 ? `${entry.playerName} (${badges.join('·')})` : entry.playerName;

    ctx.fillStyle = '#1C1917';
    ctx.font = `700 13px ${sans}`;
    ctx.fillText(truncateText(ctx, displayName, halfW - 210), innerX + 48, ry);

    // Mini equity bar
    const barX = innerX + halfW - 150;
    const barW = 76;
    drawRoundedRect(ctx, barX, ry - 9, barW, 8, 4);
    ctx.fillStyle = 'rgba(28, 25, 23, 0.08)';
    ctx.fill();
    drawRoundedRect(ctx, barX, ry - 9, Math.max(6, (entry.equityPercent / maxEq) * barW), 8, 4);
    ctx.fillStyle = entry.isChairman ? '#C8963E' : '#C04D24';
    ctx.fill();

    const pctText = `${entry.equityPercent.toFixed(1)}%`;
    ctx.fillStyle = '#1C1917';
    ctx.font = `700 12.5px ${mono}`;
    ctx.fillText(pctText, innerX + halfW - 16 - ctx.measureText(pctText).width, ry);
  });

  // Right: CEO Election Tally
  const rightX = innerX + halfW + gap;
  drawRoundedRect(ctx, rightX, y, halfW, tablesBodyH, 16);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const maxVote = Math.max(1, ...outcome.ceoTally.map((c) => c.votesPercent));
  outcome.ceoTally.forEach((cand, idx) => {
    const ry = y + 26 + idx * tallyRowH;
    const isWinner = cand.candidateId === outcome.ceoId;

    ctx.fillStyle = isWinner ? '#B84B24' : '#1C1917';
    ctx.font = `800 13.5px ${sans}`;
    ctx.fillText(
      truncateText(ctx, `${isWinner ? '★ ' : ''}${cand.candidateName}`, halfW - 160),
      rightX + 16,
      ry,
    );

    const pctStr = `${cand.votesPercent.toFixed(1)}% (${cand.voterCount})`;
    ctx.fillStyle = isWinner ? '#B84B24' : '#5E5850';
    ctx.font = `700 12px ${mono}`;
    ctx.fillText(pctStr, rightX + halfW - 16 - ctx.measureText(pctStr).width, ry);

    // Progress bar
    const barW = halfW - 32;
    drawRoundedRect(ctx, rightX + 16, ry + 7, barW, 6, 3);
    ctx.fillStyle = 'rgba(28, 25, 23, 0.08)';
    ctx.fill();
    drawRoundedRect(ctx, rightX + 16, ry + 7, Math.max(6, (cand.votesPercent / maxVote) * barW), 6, 3);
    ctx.fillStyle = isWinner ? '#C04D24' : '#A89F95';
    ctx.fill();

    // Voter list
    if (cand.voters.length > 0) {
      const voterText = cand.voters.map((v) => `${v.voterName}(${v.equityPercent.toFixed(1)}%)`).join(', ');
      ctx.fillStyle = '#5E5850';
      ctx.font = `500 11px ${sans}`;
      ctx.fillText(truncateText(ctx, voterText, barW), rightX + 16, ry + 27);
    }
  });

  // 7. Footer
  const footerY = totalHeight - outerPad - 22;
  ctx.fillStyle = '#5E5850';
  ctx.font = `600 12.5px ${sans}`;
  ctx.fillText(`${t.appName} · ${t.appSubtitle}`, innerX, footerY);

  ctx.font = `600 12.5px ${mono}`;
  const footRight = `${roomCode} · ${dateStr}`;
  ctx.fillText(footRight, innerX + innerW - ctx.measureText(footRight).width, footerY);

  const safeName = outcome.winningStartup.name
    .toLowerCase()
    .replace(/[^a-z0-9가-힣_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const link = document.createElement('a');
  link.download = `bridge-of-angels-full-report-${safeName || 'fund'}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

