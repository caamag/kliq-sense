/**
 * Cartaz do QR code para imprimir (A4 em pé, 150 dpi = 1240 × 1754 px).
 * Marca da empresa no topo, convite para responder, QR grande num painel escuro da Kliq
 * e "kliq sense" discreto no rodapé.
 */

export interface PosterData {
  qr: string;
  title: string;
  subtitle: string;
  scan: string;
  surveyTitle: string;
  poweredBy: string;
  company: { name: string; description?: string; logoUrl?: string | null };
}

export const POSTER_W = 1240;
export const POSTER_H = 1754;

const C = {
  noite: '#031C04',
  musgo: '#1D302C',
  floresta: '#195609',
  folha: '#87C53A',
  lima: '#B2E32A',
  nevoa: '#F4F6F3',
  ardosia: '#435559',
  salvia: '#6B8383',
  salviaClara: '#8FA5A5',
};
const SORA = 'Sora, system-ui, sans-serif';
const INTER = 'Inter, system-ui, sans-serif';

/** Carrega uma imagem; devolve null se falhar ou demorar (o cartaz sai sem ela). */
export function loadImage(src: string, crossOrigin = false, timeoutMs = 5000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), timeoutMs);
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/** Quebra o texto em linhas que cabem na largura; corta com reticências depois de maxLines. */
export function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Logotipo "kliq sense" (versão clara) como SVG, para desenhar no rodapé do cartaz. */
export function kliqLogoSvg(): string {
  const pieces = [
    ['#B2E32A', 18, 18, 50, 18],
    ['#87C53A', 82, 18, 82, 50],
    ['#195609', 82, 82, 50, 82],
    ['#435559', 18, 82, 18, 50],
  ]
    .map(
      ([c, x1, y1, x2, y2]) =>
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}"/>` +
        `<circle cx="${x1}" cy="${y1}" r="12" fill="${c}"/><circle cx="${x2}" cy="${y2}" r="12" fill="${c}"/>`,
    )
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="128" viewBox="0 0 560 128">` +
    `<svg x="0" y="5" width="92" height="92" viewBox="0 0 100 100"><g stroke-width="15" stroke-linecap="round">${pieces}</g>` +
    `<circle cx="50" cy="50" r="12" fill="#031C04"/></svg>` +
    `<svg x="120" y="0" width="194" height="128" viewBox="0 0 194 128"><g fill="none" stroke="#031C04" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M12 12V90"/><path d="M14 68C26 62 36 52 44 40"/><path d="M27 57C34 68 40 79 45 90"/>` +
    `<path d="M68 12V74C68 85 73 90 82 90"/><path d="M106 52V90"/><circle cx="150" cy="67" r="22"/><path d="M172 46V110C172 117 176 120 182 120"/></g>` +
    `<circle cx="106" cy="24" r="9" fill="#87C53A"/></svg>` +
    `<text x="346" y="97" font-family="Sora, system-ui, sans-serif" font-weight="300" font-size="62" letter-spacing="1" fill="#6B8383">sense</text></svg>`
  );
}

async function ensureFonts() {
  try {
    await Promise.all(
      ['700 100px Sora', '600 40px Sora', '300 40px Sora', '400 30px Inter', '600 30px Inter'].map((f) => document.fonts.load(f)),
    );
  } catch {
    /* sem a API de fontes: usa a fonte do sistema */
  }
}

/** Desenha o cartaz. As imagens já vêm carregadas (logo pode ser null). */
export function drawPoster(
  ctx: CanvasRenderingContext2D,
  data: PosterData,
  images: { qr: HTMLImageElement | null; logo: HTMLImageElement | null; kliq: HTMLImageElement | null },
) {
  const W = POSTER_W;
  const M = 90; // margem
  ctx.textBaseline = 'alphabetic';

  // Fundo: névoa, brilhos lima e a grade sutil da Kliq
  ctx.fillStyle = C.nevoa;
  ctx.fillRect(0, 0, W, POSTER_H);
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(244,246,243,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, POSTER_H);
  };
  glow(0, 420, 760, 'rgba(178,227,42,0.22)');
  glow(W, 0, 900, 'rgba(135,197,58,0.20)');
  ctx.strokeStyle = 'rgba(3,28,4,0.035)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, POSTER_H);
    ctx.stroke();
  }
  for (let y = 0; y <= POSTER_H; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Marca da empresa
  const tile = 132;
  const top = 96;
  ctx.save();
  roundRect(ctx, M, top, tile, tile, 34);
  ctx.fillStyle = images.logo ? '#FFFFFF' : C.noite;
  ctx.fill();
  if (images.logo) {
    ctx.strokeStyle = '#E3EAE0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();
    const pad = 14;
    const box = tile - pad * 2;
    const ratio = Math.min(box / images.logo.width, box / images.logo.height);
    const w = images.logo.width * ratio;
    const h = images.logo.height * ratio;
    ctx.drawImage(images.logo, M + (tile - w) / 2, top + (tile - h) / 2, w, h);
  } else {
    ctx.fillStyle = C.lima;
    ctx.font = `600 64px ${SORA}`;
    ctx.textAlign = 'center';
    ctx.fillText(data.company.name.trim().charAt(0).toUpperCase() || '?', M + tile / 2, top + tile / 2 + 23);
  }
  ctx.restore();

  ctx.textAlign = 'left';
  const textX = M + tile + 32;
  const textW = W - textX - M;
  ctx.fillStyle = C.noite;
  ctx.font = `600 48px ${SORA}`;
  const nameLines = wrapLines(ctx, data.company.name, textW, 1);
  const desc = data.company.description?.trim();
  ctx.fillText(nameLines[0] ?? '', textX, desc ? top + 58 : top + tile / 2 + 17);
  if (desc) {
    ctx.fillStyle = C.ardosia;
    ctx.font = `400 28px ${INTER}`;
    wrapLines(ctx, desc, textW, 2).forEach((l, i) => ctx.fillText(l, textX, top + 100 + i * 36));
  }

  // Convite
  ctx.fillStyle = C.noite;
  ctx.font = `700 100px ${SORA}`;
  // Largura menor de propósito: o convite quebra em duas linhas e a última ganha o verde
  const titleLines = wrapLines(ctx, data.title, 800, 2);
  let y = 410;
  titleLines.forEach((l, i) => {
    ctx.fillStyle = i === titleLines.length - 1 && titleLines.length > 1 ? C.floresta : C.noite;
    ctx.fillText(l, M, y);
    y += 112;
  });
  ctx.fillStyle = C.ardosia;
  ctx.font = `400 36px ${INTER}`;
  y -= 40;
  wrapLines(ctx, data.subtitle, W - M * 2, 2).forEach((l) => {
    ctx.fillText(l, M, y);
    y += 48;
  });

  // Painel escuro com o QR
  const panelY = Math.max(y + 24, 760);
  const panelH = 840;
  ctx.save();
  roundRect(ctx, M, panelY, W - M * 2, panelH, 64);
  ctx.fillStyle = C.noite;
  ctx.fill();
  ctx.clip();
  const pg = ctx.createRadialGradient(W - M - 60, panelY + 40, 0, W - M - 60, panelY + 40, 520);
  pg.addColorStop(0, 'rgba(25,86,9,0.75)');
  pg.addColorStop(1, 'rgba(25,86,9,0)');
  ctx.fillStyle = pg;
  ctx.fillRect(M, panelY, W - M * 2, panelH);
  ctx.restore();

  const card = 600;
  const cardX = (W - card) / 2;
  const cardY = panelY + 64;
  roundRect(ctx, cardX - 14, cardY - 14, card + 28, card + 28, 58);
  ctx.fillStyle = 'rgba(178,227,42,0.22)';
  ctx.fill();
  roundRect(ctx, cardX, cardY, card, card, 46);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  if (images.qr) ctx.drawImage(images.qr, cardX + 30, cardY + 30, card - 60, card - 60);

  ctx.textAlign = 'center';
  const scanY = cardY + card + 82;
  ctx.font = `600 36px ${INTER}`;
  const scanW = ctx.measureText(data.scan).width;
  ctx.fillStyle = C.lima;
  ctx.beginPath();
  ctx.arc(W / 2 - scanW / 2 - 26, scanY - 12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(data.scan, W / 2 + 4, scanY);
  ctx.fillStyle = C.salviaClara;
  ctx.font = `400 28px ${INTER}`;
  ctx.fillText(wrapLines(ctx, data.surveyTitle, W - M * 2 - 120, 1)[0] ?? '', W / 2, scanY + 50);

  // Rodapé: "kliq sense", discreto
  const footY = panelY + panelH + 82;
  ctx.font = `400 24px ${INTER}`;
  ctx.fillStyle = C.salvia;
  const label = data.poweredBy;
  const labelW = ctx.measureText(label).width;
  const logoH = 40;
  const logoW = (560 / 128) * logoH;
  const total = labelW + 16 + logoW;
  const startX = (W - total) / 2;
  ctx.textAlign = 'left';
  ctx.fillText(label, startX, footY);
  if (images.kliq) ctx.drawImage(images.kliq, startX + labelW + 16, footY - logoH + 9, logoW, logoH);
}

/** Monta o cartaz e devolve um PNG (data URL). */
export async function buildPoster(data: PosterData): Promise<string> {
  await ensureFonts();
  const [qr, logo, kliq] = await Promise.all([
    loadImage(data.qr),
    data.company.logoUrl ? loadImage(data.company.logoUrl, /^https?:/i.test(data.company.logoUrl)) : Promise.resolve(null),
    loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(kliqLogoSvg())}`),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  drawPoster(ctx, data, { qr, logo, kliq });
  try {
    return canvas.toDataURL('image/png');
  } catch {
    // Logo de outro site sem permissão (CORS) "suja" o canvas: refaz sem a logo
    drawPoster(ctx, data, { qr, logo: null, kliq });
    return canvas.toDataURL('image/png');
  }
}
