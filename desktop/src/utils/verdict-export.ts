import { createAvatar } from '@dicebear/core';
import * as pixelArt from '@dicebear/pixel-art';
import type { VerdictData } from '../../../src/shared/verdict';
import { bi, getPresetBadge } from '@/i18n';

export interface VerdictCardExportMeta {
  goal: string;
  modelLabel?: string;
  costLabel?: string;
  tokensLabel?: string;
  agentCount?: number;
}

function toneColors(tone: VerdictData['tone']) {
  if (tone === 'pass') {
    return {
      main: '#34D399',
      soft: 'rgba(52, 211, 153, 0.16)',
      border: 'rgba(52, 211, 153, 0.45)',
    };
  }
  if (tone === 'fail') {
    return {
      main: '#F87171',
      soft: 'rgba(248, 113, 113, 0.16)',
      border: 'rgba(248, 113, 113, 0.45)',
    };
  }
  return {
    main: '#F59E0B',
    soft: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.48)',
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const lines: string[] = [];
  let current = '';

  const chars = Array.from(clean);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    const test = current + ch;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
      continue;
    }

    // Try backtracking to a whitespace boundary for Latin prose
    const lastSpace = current.lastIndexOf(' ');
    if (lastSpace > current.length * 0.45 && /[a-zA-Z0-9]/.test(ch)) {
      lines.push(current.slice(0, lastSpace).trimEnd());
      current = current.slice(lastSpace + 1) + ch;
    } else {
      lines.push(current.trimEnd());
      current = ch === ' ' ? '' : ch;
    }

    if (lines.length >= maxLines) {
      let last = lines[maxLines - 1] ?? '';
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = `${last.trimEnd()}…`;
      return lines;
    }
  }

  if (current.trim()) {
    lines.push(current.trim());
  }
  return lines.slice(0, maxLines);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderVerdictCardPng(
  verdict: VerdictData,
  meta: VerdictCardExportMeta,
): Promise<Blob> {
  const W = 1200;
  const PAD = 48;
  const INNER = W - PAD * 2;
  const DPR = 2;

  const palette = toneColors(verdict.tone);
  const presetInfo = getPresetBadge(verdict.preset === 'default' ? null : verdict.preset);
  const fontSans =
    '"Segoe UI", "PingFang SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif';
  const fontMono = '"Cascadia Code", "JetBrains Mono", Consolas, monospace';

  // Load pixel avatars in parallel
  const critics = verdict.critics.slice(0, 3);
  const avatarImages = await Promise.all(
    critics.map((c) => {
      const uri = createAvatar(pixelArt, { seed: c.avatarSeed, size: 96 }).toDataUri();
      return loadImage(uri);
    }),
  );

  // Measure dynamic layout height using a scratch context
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;

  mctx.font = `700 32px ${fontSans}`;
  const headlineLines = wrapCanvasText(mctx, verdict.headline, INNER - 230, 2);

  mctx.font = `400 18px ${fontSans}`;
  const summaryLines = wrapCanvasText(mctx, verdict.summary, INNER - 230, 3);

  mctx.font = `400 16px ${fontSans}`;
  const findingWrapped = verdict.findings.slice(0, 4).map((f) => wrapCanvasText(mctx, f, INNER - 72, 2));

  const criticCardGap = 18;
  const criticCardW = critics.length > 0 ? (INNER - criticCardGap * (critics.length - 1)) / critics.length : INNER;
  mctx.font = `400 15.5px ${fontSans}`;
  const criticQuotes = critics.map((c) => wrapCanvasText(mctx, `“${c.quote}”`, criticCardW - 36, 4));
  const maxQuoteLines = Math.max(2, ...criticQuotes.map((q) => q.length));
  const criticCardH = 126 + maxQuoteLines * 24;

  const headerH = 56;
  const heroH = Math.max(152, 66 + headlineLines.length * 42 + summaryLines.length * 26);
  const findingsBodyH =
    findingWrapped.length > 0
      ? 54 + findingWrapped.reduce((sum, lines) => sum + lines.length * 24 + 14, 0)
      : 0;
  const footerH = 62;

  const totalH =
    PAD +
    headerH +
    20 +
    heroH +
    24 +
    (critics.length > 0 ? criticCardH + 24 : 0) +
    (findingsBodyH > 0 ? findingsBodyH + 24 : 0) +
    footerH +
    PAD;

  const canvas = document.createElement('canvas');
  canvas.width = W * DPR;
  canvas.height = totalH * DPR;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(DPR, DPR);

  // 1. Sanctuary Dark Background (#0A0F15) + Blueprint Grid + Subtle Radial Glow
  ctx.fillStyle = '#0A0F15';
  ctx.fillRect(0, 0, W, totalH);

  const glow = ctx.createRadialGradient(W * 0.5, 0, 20, W * 0.5, 0, 640);
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  glow.addColorStop(1, 'rgba(10, 15, 21, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 420);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, totalH);
    ctx.stroke();
  }
  for (let gy = 0; gy < totalH; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Outer card frame border + top color bar
  drawRoundedRect(ctx, 18, 18, W - 36, totalH - 36, 20);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const topBar = ctx.createLinearGradient(PAD, 0, W - PAD, 0);
  topBar.addColorStop(0, '#38BDF8');
  topBar.addColorStop(0.5, palette.main);
  topBar.addColorStop(1, '#34D399');
  ctx.fillStyle = topBar;
  drawRoundedRect(ctx, PAD, 18, INNER, 4, 2);
  ctx.fill();

  let y = PAD;

  // 2. Top Brand & Receipt Header
  ctx.fillStyle = '#38BDF8';
  ctx.font = `700 15px ${fontMono}`;
  ctx.fillText('SHIFT // PIXEL AI DREAM TEAM', PAD, y + 20);

  const tagText = presetInfo ? presetInfo.label.toUpperCase() : 'AI VERDICT CARD';
  ctx.font = `700 13px ${fontSans}`;
  const tagW = ctx.measureText(tagText).width + 24;
  drawRoundedRect(ctx, PAD + 286, y + 3, tagW, 24, 12);
  ctx.fillStyle = palette.soft;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = palette.main;
  ctx.fillText(tagText, PAD + 298, y + 20);

  // Right telemetry pills
  const rightMeta = [meta.modelLabel, meta.tokensLabel, meta.costLabel].filter(Boolean).join('  ·  ');
  if (rightMeta) {
    ctx.font = `600 13px ${fontMono}`;
    const mw = ctx.measureText(rightMeta).width;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(rightMeta, W - PAD - mw, y + 20);
  }

  // Goal subtitle line
  ctx.font = `400 14px ${fontSans}`;
  ctx.fillStyle = '#64748B';
  const goalLine = wrapCanvasText(ctx, `${bi('评审目标', 'Target')}: ${meta.goal}`, INNER, 1)[0] ?? '';
  ctx.fillText(goalLine, PAD, y + 46);

  y += headerH + 20;

  // 3. Hero Verdict Box
  drawRoundedRect(ctx, PAD, y, INNER, heroH, 16);
  ctx.fillStyle = 'rgba(16, 24, 35, 0.94)';
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Verdict Stamp Pill
  const stampText = verdict.verdict.toUpperCase();
  ctx.font = `800 15px ${fontMono}`;
  const stampW = ctx.measureText(stampText).width + 28;
  drawRoundedRect(ctx, PAD + 24, y + 22, stampW, 30, 8);
  ctx.fillStyle = palette.soft;
  ctx.fill();
  ctx.strokeStyle = palette.main;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = palette.main;
  ctx.fillText(stampText, PAD + 38, y + 42);

  // Headline & Summary
  let textY = y + 84;
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 30px ${fontSans}`;
  for (const line of headlineLines) {
    ctx.fillText(line, PAD + 24, textY);
    textY += 40;
  }

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `400 17px ${fontSans}`;
  textY += 4;
  for (const line of summaryLines) {
    ctx.fillText(line, PAD + 24, textY);
    textY += 25;
  }

  // Right Score Gauge Box
  const scoreBoxW = 164;
  const scoreBoxH = 108;
  const scoreBoxX = PAD + INNER - scoreBoxW - 24;
  const scoreBoxY = y + Math.round((heroH - scoreBoxH) / 2);
  drawRoundedRect(ctx, scoreBoxX, scoreBoxY, scoreBoxW, scoreBoxH, 14);
  ctx.fillStyle = '#0A0F15';
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = palette.main;
  ctx.font = `800 44px ${fontMono}`;
  const scoreStr = verdict.score.toFixed(1);
  const sw = ctx.measureText(scoreStr).width;
  ctx.fillText(scoreStr, scoreBoxX + (scoreBoxW - sw) / 2, scoreBoxY + 58);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 13px ${fontMono}`;
  const outOf = '/ 10.0 SCORE';
  const ow = ctx.measureText(outOf).width;
  ctx.fillText(outOf, scoreBoxX + (scoreBoxW - ow) / 2, scoreBoxY + 86);

  y += heroH + 24;

  // 4. Pixel Critic Cards
  if (critics.length > 0) {
    for (let i = 0; i < critics.length; i++) {
      const critic = critics[i]!;
      const cx = PAD + i * (criticCardW + criticCardGap);

      drawRoundedRect(ctx, cx, y, criticCardW, criticCardH, 14);
      ctx.fillStyle = '#101823';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Avatar box
      drawRoundedRect(ctx, cx + 18, y + 18, 56, 56, 10);
      ctx.fillStyle = '#0A0F15';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.stroke();

      const img = avatarImages[i];
      if (img) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, cx + 22, y + 22, 48, 48);
        ctx.restore();
      }

      // Critic Name + Role + Score
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `700 15.5px ${fontSans}`;
      const nameLine = wrapCanvasText(ctx, critic.name, criticCardW - 156, 1)[0] ?? critic.name;
      ctx.fillText(nameLine, cx + 86, y + 40);

      ctx.fillStyle = '#38BDF8';
      ctx.font = `600 12px ${fontMono}`;
      const roleLine = wrapCanvasText(ctx, critic.role, criticCardW - 156, 1)[0] ?? critic.role;
      ctx.fillText(roleLine, cx + 86, y + 61);

      if (critic.score !== null) {
        const scText = `${critic.score.toFixed(1)}`;
        ctx.font = `700 13px ${fontMono}`;
        const pillW = ctx.measureText(scText).width + 16;
        drawRoundedRect(ctx, cx + criticCardW - pillW - 16, y + 22, pillW, 24, 6);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
        ctx.stroke();
        ctx.fillStyle = '#FBBF24';
        ctx.fillText(scText, cx + criticCardW - pillW - 8, y + 39);
      }

      // Quote divider
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx + 18, y + 88);
      ctx.lineTo(cx + criticCardW - 18, y + 88);
      ctx.stroke();

      // Quote text
      ctx.fillStyle = '#E2E8F0';
      ctx.font = `400 15px ${fontSans}`;
      let qy = y + 112;
      for (const qLine of criticQuotes[i] ?? []) {
        ctx.fillText(qLine, cx + 18, qy);
        qy += 23;
      }
    }
    y += criticCardH + 24;
  }

  // 5. Top Findings Section
  if (findingsBodyH > 0) {
    drawRoundedRect(ctx, PAD, y, INNER, findingsBodyH, 14);
    ctx.fillStyle = 'rgba(13, 20, 30, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#34D399';
    ctx.font = `700 13px ${fontMono}`;
    ctx.fillText(bi('TOP FINDINGS // 优先行动清单', 'TOP FINDINGS // PRIORITY ACTION PLAN'), PAD + 22, y + 30);

    let fy = y + 58;
    for (let i = 0; i < findingWrapped.length; i++) {
      const lines = findingWrapped[i]!;
      drawRoundedRect(ctx, PAD + 22, fy - 14, 22, 22, 6);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.font = `700 12px ${fontMono}`;
      ctx.fillText(String(i + 1), PAD + 29, fy + 1);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = `400 15.5px ${fontSans}`;
      for (const line of lines) {
        ctx.fillText(line, PAD + 56, fy + 1);
        fy += 24;
      }
      fy += 12;
    }
    y += findingsBodyH + 24;
  }

  // 6. Viral Footer Bar
  drawRoundedRect(ctx, PAD, y, INNER, footerH, 12);
  ctx.fillStyle = '#0D1520';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('Shift · MIT Open Source', PAD + 20, y + 28);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `400 13px ${fontSans}`;
  ctx.fillText(
    bi(
      '把行业大佬招进你的本地像素 AI 办公室 · 毒舌评审 + 一键真交付',
      'Hire industry legends into your local Pixel AI Office · Roast & Ship',
    ),
    PAD + 20,
    y + 49,
  );

  const urlText = 'github.com/chen9965/shift';
  ctx.font = `700 14px ${fontMono}`;
  const uw = ctx.measureText(urlText).width;
  ctx.fillStyle = '#38BDF8';
  ctx.fillText(urlText, PAD + INNER - uw - 20, y + 36);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Failed to render PNG scorecard'))),
      'image/png',
    );
  });
}
