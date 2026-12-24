#!/usr/bin/env node
/**
 * Deterministic SVG generator for the NiubiGEO Monochrome Precision Telemetry Grid
 * (Vercel / Linear / Bloomberg industrial telemetry aesthetic).
 *
 * Design invariants:
 *   - Strictly monochrome zinc/obsidian palette (#09090B, #FAFAFA, #E4E4E7, #222226)
 *   - 4px industrial outer corner radius, zero shadows, full-bleed 1px crosshairs
 *   - Authentic official monochrome SVG brand logos + bold name + mono domain
 *   - 32-segment vertical micro-tick meter (2px x 10px, 2px gap, 0px radius)
 *   - Native SVG <tspan> + tabular-nums for zero font overlap across OSes
 */
import fs from 'node:fs';
import path from 'node:path';

type Theme = 'light' | 'dark';
type Locale = 'en' | 'zh';

interface BenchmarkRecord {
  slug: string;
  category_slug: string;
  brand_name: string;
  brand_domain: string;
  chatgpt_mention_rate: string;
  chatgpt_top_pick_rate: string;
  perplexity_mention_rate: string;
  perplexity_top_pick_rate: string;
  total_cited_urls: number;
  brand_supporting_urls: number;
  competitor_supporting_urls: number;
}

interface ExportPayload {
  generated_at: string;
  total_brands: number;
  total_categories: number;
  total_cited_urls: number;
  categories: Array<{ slug: string; name: string; count: number }>;
  benchmarks: BenchmarkRecord[];
}

const SCRATCH_ROOT =
  '/Users/herchejane/.gemini/antigravity/brain/0b9f92f5-eb7e-4578-aa17-407ccad7c9e3/scratch/github_ops';
const DATA_PATH = process.argv[2] || path.join(SCRATCH_ROOT, 'benchmarks_export.json');
const NIUBIGEO_OUT = process.argv[3] || path.join(SCRATCH_ROOT, 'niubigeo', 'assets', 'readme');

fs.mkdirSync(NIUBIGEO_OUT, { recursive: true });

const data: ExportPayload = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

const SANS =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'PingFang SC', 'Hiragino Sans GB', 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO =
  "'SF Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

const PALETTE: Record<
  Theme,
  {
    bg: string;
    chromeBg: string;
    border: string;
    text1: string;
    text2: string;
    text3: string;
    tickBrand: string;
    tickNeutral: string;
    tickRivalFill: string;
    tickRivalStroke: string;
    invBg: string;
    invText: string;
    emblemTile: string;
    emblemBorder: string;
    emblemFill: string;
  }
> = {
  light: {
    bg: '#FFFFFF',
    chromeBg: '#FAFAFA',
    border: '#E4E4E7',
    text1: '#09090B',
    text2: '#3F3F46',
    text3: '#71717A',
    tickBrand: '#09090B',
    tickNeutral: '#E4E4E7',
    tickRivalFill: '#A1A1AA',
    tickRivalStroke: '#71717A',
    invBg: '#09090B',
    invText: '#FAFAFA',
    emblemTile: '#09090B',
    emblemBorder: '#18181B',
    emblemFill: '#FAFAFA',
  },
  dark: {
    bg: '#09090B',
    chromeBg: '#111114',
    border: '#222226',
    text1: '#FAFAFA',
    text2: '#A1A1AA',
    text3: '#71717A',
    tickBrand: '#FAFAFA',
    tickNeutral: '#27272A',
    tickRivalFill: '#52525B',
    tickRivalStroke: '#8E8E98',
    invBg: '#FAFAFA',
    invText: '#09090B',
    emblemTile: '#111114',
    emblemBorder: '#27272A',
    emblemFill: '#FAFAFA',
  },
};

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseFrac(raw: string): [number, number] {
  const m = raw.match(/(\d+)\s*\/\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
}

const BRAND_ICONS: Record<string, { vb: number; d: string; inset?: number }> = {
  "cloudflare": {
    "vb": 24,
    "d": "M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727"
  },
  "shopify": {
    "vb": 24,
    "d": "M15.337 23.979l7.216-1.561s-2.604-17.613-2.625-17.73c-.018-.116-.114-.192-.211-.192s-1.929-.136-1.929-.136-1.275-1.274-1.439-1.411c-.045-.037-.075-.057-.121-.074l-.914 21.104h.023zM11.71 11.305s-.81-.424-1.774-.424c-1.447 0-1.504.906-1.504 1.141 0 1.232 3.24 1.715 3.24 4.629 0 2.295-1.44 3.76-3.406 3.76-2.354 0-3.54-1.465-3.54-1.465l.646-2.086s1.245 1.066 2.28 1.066c.675 0 .975-.545.975-.932 0-1.619-2.654-1.694-2.654-4.359-.034-2.237 1.571-4.416 4.827-4.416 1.257 0 1.875.361 1.875.361l-.945 2.715-.02.01zM11.17.83c.136 0 .271.038.405.135-.984.465-2.064 1.639-2.508 3.992-.656.213-1.293.405-1.889.578C7.697 3.75 8.951.84 11.17.84V.83zm1.235 2.949v.135c-.754.232-1.583.484-2.394.736.466-1.777 1.333-2.645 2.085-2.971.193.501.309 1.176.309 2.1zm.539-2.234c.694.074 1.141.867 1.429 1.755-.349.114-.735.231-1.158.366v-.252c0-.752-.096-1.371-.271-1.871v.002zm2.992 1.289c-.02 0-.06.021-.078.021s-.289.075-.714.21c-.423-1.233-1.176-2.37-2.508-2.37h-.115C12.135.209 11.669 0 11.265 0 8.159 0 6.675 3.877 6.21 5.846c-1.194.365-2.063.636-2.16.674-.675.213-.694.232-.772.87-.075.462-1.83 14.063-1.83 14.063L15.009 24l.927-21.166z"
  },
  "profound": {
    "vb": 32,
    "d": "M5.85999 19.1278V13.2544C5.85999 12.8293 5.95905 12.4089 6.14859 12.0298C6.33564 11.6529 6.60968 11.3259 6.94809 11.0759L14.3409 5.61976C14.8133 5.27034 15.3851 5.0812 15.9727 5.08H15.9961C16.6037 5.08 17.191 5.275 17.6809 5.63614L25.0519 11.0759C25.3888 11.3239 25.6626 11.6515 25.8522 12.0298C26.0409 12.4089 26.14 12.8285 26.14 13.2544V17.9648C26.14 18.3907 26.0409 18.8103 25.8514 19.1894C25.6643 19.5663 25.3903 19.8933 25.0519 20.1434L17.6653 25.5893C17.1832 25.946 16.5996 26.139 16 26.14C15.3981 26.1401 14.8121 25.9468 14.3284 25.5885L11.8067 23.7298V16.482C11.8067 16.4597 11.8124 16.4391 11.8239 16.4204C11.8348 16.4023 11.8504 16.3875 11.8691 16.3775C11.8877 16.3675 11.9087 16.363 11.9298 16.3646C11.9508 16.3663 11.9709 16.374 11.9877 16.3869L15.9337 19.2986C15.9527 19.3132 15.976 19.3211 16 19.3211C16.0239 19.3211 16.0472 19.3132 16.0663 19.2986L20.9358 15.7052C20.9507 15.6942 20.9628 15.6798 20.9711 15.6633C20.9793 15.6468 20.9836 15.6285 20.9834 15.61C20.9837 15.5916 20.9795 15.5734 20.9714 15.5568C20.9633 15.5403 20.9514 15.5259 20.9366 15.5148L16.0663 11.9214C16.0472 11.9068 16.0239 11.899 16 11.899C15.976 11.899 15.9527 11.9068 15.9337 11.9214L6.04095 19.2214C6.02822 19.2308 6.01367 19.2373 5.99823 19.2407C5.9828 19.244 5.96683 19.2441 5.95138 19.2408C5.93592 19.2376 5.92132 19.2311 5.90853 19.2219C5.89574 19.2126 5.88504 19.2008 5.87715 19.1871C5.86622 19.1692 5.8603 19.1487 5.85999 19.1278Z",
    "inset": 0.92
  },
  "figma": {
    "vb": 24,
    "d": "M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148zm7.704 0h-.098c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h.098c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.49-4.49 4.49zm-.097-7.509c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h.098c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-.098z"
  },
  "supabase": {
    "vb": 24,
    "d": "M11.9 1.036c-.015-.986-1.26-1.41-1.874-.637L.764 12.05C-.33 13.427.65 15.455 2.409 15.455h9.579l.113 7.51c.014.985 1.259 1.408 1.873.636l9.262-11.653c1.093-1.375.113-3.403-1.645-3.403h-9.642z"
  },
  "cursor": {
    "vb": 24,
    "d": "M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23"
  },
  "ahrefs": {
    "vb": 16,
    "d": "M3.34529 0.999832V3.60448L10.3453 3.59877V6.53472L6.45228 6.54043C3.64012 6.54043 2.04297 8.01416 2.04297 10.7115C2.04297 13.4088 3.64012 14.9998 6.45228 14.9998H6.65469C8.20705 14.9998 9.40072 14.3758 10.3453 13.4541V14.6743H13.7639V0.999832H3.34529ZM7.5318 12.4649C6.09171 12.4649 5.43968 11.9029 5.43968 10.7115C5.43968 9.52003 6.09226 9.00278 7.5318 8.98068H10.3666C10.3666 10.9364 9.46686 12.3527 7.5318 12.4649Z"
  }
};

function renderMonochromeBrandLogo(key: string, x: number, y: number, theme: Theme): string {
  const p = PALETTE[theme];
  const icon = BRAND_ICONS[key];
  if (!icon) return '';
  const tile = 26;
  const glyph = icon.inset ? tile * 0.72 : 14.5;
  const scale = glyph / icon.vb;
  const offset = (tile - glyph) / 2;
  return `<g transform="translate(${x}, ${y})">
    <rect width="${tile}" height="${tile}" rx="4" fill="${p.chromeBg}" stroke="${p.border}" stroke-width="1"/>
    <g transform="translate(${offset.toFixed(2)}, ${offset.toFixed(2)}) scale(${scale.toFixed(6)})">
      <path d="${icon.d}" fill="${p.text1}"/>
    </g>
  </g>`;
}

interface RowSpec {
  idx: string;
  key: string;
  slug: string;
  sectorEn: string;
  sectorZh: string;
}

const ROWS: RowSpec[] = [
  { idx: '01', key: 'cloudflare', slug: 'cloudflare-ai-visibility', sectorEn: 'DevTools', sectorZh: '开发者工具' },
  { idx: '02', key: 'shopify', slug: 'shopify-ai-visibility', sectorEn: 'Commerce', sectorZh: '电商与支付' },
  { idx: '03', key: 'profound', slug: 'profound-ai-visibility', sectorEn: 'GEO Tools', sectorZh: 'GEO 工具' },
  { idx: '04', key: 'figma', slug: 'figma-ai-visibility', sectorEn: 'Design', sectorZh: '产品与设计' },
  { idx: '05', key: 'supabase', slug: 'supabase-ai-visibility', sectorEn: 'DevTools', sectorZh: '开发者工具' },
  { idx: '06', key: 'ahrefs', slug: 'ahrefs-ai-visibility', sectorEn: 'SEO Tools', sectorZh: 'SEO 工具' },
];

/**
 * 32-segment precision micro-tick meter (2px wide x 10px tall, 2px gap, sharp 0px corners).
 * Left = solid high-contrast Brand ticks, Middle = subtle Neutral notch ticks,
 * Right = high-density diagonal-hatched monochrome Rival-Only ticks.
 */
function renderMicroTicks(
  x0: number,
  y0: number,
  brand: number,
  rival: number,
  total: number,
  theme: Theme,
  hatchId: string,
): string {
  const p = PALETTE[theme];
  const N = 32;
  const safeTotal = Math.max(1, total);
  const neutral = Math.max(0, safeTotal - brand - rival);

  let nBrand = Math.max(brand > 0 ? 1 : 0, Math.round((N * brand) / safeTotal));
  let nRival = Math.max(rival > 0 ? 1 : 0, Math.round((N * rival) / safeTotal));
  let nNeutral = Math.max(0, N - nBrand - nRival);
  if (nBrand + nRival > N) {
    nRival = N - nBrand;
    nNeutral = 0;
  } else if (neutral === 0) {
    nRival = N - nBrand;
    nNeutral = 0;
  }

  const parts: string[] = [];
  for (let i = 0; i < N; i++) {
    const x = x0 + i * 4; // 2px tick + 2px gap
    if (i < nBrand) {
      parts.push(`<rect x="${x}" y="${y0}" width="2" height="10" fill="${p.tickBrand}"/>`);
    } else if (i < nBrand + nNeutral) {
      // Subtle lower-amplitude neutral tick for crisp visual separation
      parts.push(`<rect x="${x}" y="${y0 + 3}" width="2" height="4" fill="${p.tickNeutral}"/>`);
    } else {
      // High-density diagonal-hatched monochrome rival tick
      parts.push(`<rect x="${x}" y="${y0}" width="2" height="10" fill="url(#${hatchId})"/>`);
    }
  }
  return parts.join('');
}

function renderTelemetryGrid(theme: Theme, locale: Locale): string {
  const p = PALETTE[theme];
  const isZh = locale === 'zh';
  const W = 880;
  const TOP_H = 34;
  const HEAD_H = 30;
  const ROW_H = 48;
  const FOOT_H = 32;
  const H = TOP_H + HEAD_H + ROWS.length * ROW_H + FOOT_H; // 384px

  // Vertical crosshair column boundaries
  const X_BRAND = 46;
  const X_SECTOR = 254;
  const X_MENTION = 362;
  const X_TOP1 = 484;
  const X_CITE = 604;

  const hatchId = `rivalHatch_${theme}`;

  const topLeft = isZh
    ? `实时实测遥测矩阵  /  ${data.total_brands} 品牌 · ${data.total_categories} 品类 · ${data.total_cited_urls.toLocaleString('en-US')} 外部引用`
    : `LIVE BENCHMARK TELEMETRY  /  ${data.total_brands} BRANDS · ${data.total_categories} SECTORS · ${data.total_cited_urls.toLocaleString('en-US')} CITED URLS`;
  const topRight = isZh
    ? `CHATGPT + PERPLEXITY    [查看全部 ${data.total_brands} 品牌 ↗]`
    : `CHATGPT + PERPLEXITY    [EXPLORE ALL ${data.total_brands} ↗]`;

  const hBrand = isZh ? '品牌 / 域名' : 'BRAND / DOMAIN';
  const hSector = isZh ? '赛道' : 'SECTOR';
  const hMention = isZh ? 'AI 提及率' : 'MENTION RATE';
  const hTop1 = isZh ? '首推率 (#1)' : '#1 TOP PICK';
  const hCite = isZh ? '外部引用分布 · 品牌 : 竞品 (总数)' : 'CITATIONS · BRAND : RIVAL (TOTAL)';

  const legendBrand = isZh ? '支持品牌' : 'BRAND URLS';
  const legendNeutral = isZh ? '中性来源' : 'NEUTRAL';
  const legendRival = isZh ? '竞品压制' : 'RIVAL-ONLY';
  const footRight = isZh
    ? '15 组无品牌买方问法 / 品牌 · 2026-12 · NIUBIGEO.AI/RESEARCH'
    : '15 UNBRANDED PROMPTS / BRAND · DEC 2026 · NIUBIGEO.AI/RESEARCH';

  const ariaRows: string[] = [];
  const rowSvgs: string[] = [];
  ROWS.forEach((spec, i) => {
    const rec = data.benchmarks.find((b) => b.slug === spec.slug);
    if (!rec) throw new Error(`Missing record: ${spec.slug}`);

    const [cgM, cgN] = parseFrac(rec.chatgpt_mention_rate);
    const [pxM, pxN] = parseFrac(rec.perplexity_mention_rate);
    const [cgT] = parseFrac(rec.chatgpt_top_pick_rate);
    const [pxT] = parseFrac(rec.perplexity_top_pick_rate);

    const judged = cgN + pxN;
    const mentions = cgM + pxM;
    const top1 = cgT + pxT;
    const mentionPct = ((mentions / Math.max(1, judged)) * 100).toFixed(1);
    const top1Num = (top1 / Math.max(1, judged)) * 100;
    const top1Pct = top1Num.toFixed(1);

    const yTop = TOP_H + HEAD_H + i * ROW_H;
    const yMid = yTop + ROW_H / 2;
    const sector = isZh ? spec.sectorZh : spec.sectorEn;

    const bUrls = rec.brand_supporting_urls;
    const rUrls = rec.competitor_supporting_urls;
    const tUrls = rec.total_cited_urls;
    ariaRows.push(`${rec.brand_name} ${mentionPct}% / ${top1Pct}% #1 (${bUrls}:${rUrls})`);

    // Monochrome high-contrast inversion ONLY for severe top-pick deficit (<12%, i.e. Ahrefs 7.7%)
    const isDeficit = top1Num < 12;
    const top1Cell = isDeficit
      ? `<rect x="${X_TOP1 + 14}" y="${yMid - 10}" width="48" height="20" rx="2" fill="${p.invBg}"/>
    <text x="${X_TOP1 + 38}" y="${yMid + 4}" text-anchor="middle" fill="${p.invText}" font-family="${MONO}" font-size="12" font-weight="700" font-variant-numeric="tabular-nums">${top1Pct}%</text>
    <text x="${X_TOP1 + 69}" y="${yMid + 4}" fill="${p.text3}" font-family="${MONO}" font-size="11" font-weight="500" font-variant-numeric="tabular-nums">${top1}/${judged}</text>`
      : `<text x="${X_TOP1 + 14}" y="${yMid + 4}" fill="${top1Num < 20 ? p.text2 : p.text1}" font-family="${MONO}" font-size="13" font-weight="700" font-variant-numeric="tabular-nums">${top1Pct}%<tspan dx="6" fill="${p.text3}" font-size="11" font-weight="400">${top1}/${judged}</tspan></text>`;

    const ticks = renderMicroTicks(X_CITE + 14, yMid - 5, bUrls, rUrls, tUrls, theme, hatchId);

    rowSvgs.push(`
  <!-- Row ${spec.idx}: ${rec.brand_name} -->
  ${i > 0 ? `<line x1="0" y1="${yTop}" x2="${W}" y2="${yTop}" stroke="${p.border}" stroke-width="1"/>` : ''}
  <text x="${X_BRAND / 2}" y="${yMid + 4}" text-anchor="middle" fill="${p.text3}" font-family="${MONO}" font-size="11" font-weight="500">${spec.idx}</text>

  ${renderMonochromeBrandLogo(spec.key, X_BRAND + 12, yMid - 13, theme)}
  <text x="${X_BRAND + 48}" y="${yTop + 21}" fill="${p.text1}" font-family="${SANS}" font-size="13.5" font-weight="600" letter-spacing="-0.01em">${esc(rec.brand_name)}</text>
  <text x="${X_BRAND + 48}" y="${yTop + 37}" fill="${p.text3}" font-family="${MONO}" font-size="10.5" font-weight="400">${esc(rec.brand_domain)}</text>

  <text x="${X_SECTOR + 14}" y="${yMid + 4}" fill="${p.text2}" font-family="${SANS}" font-size="12" font-weight="500">${esc(sector)}</text>

  <text x="${X_MENTION + 14}" y="${yMid + 4}" fill="${p.text1}" font-family="${MONO}" font-size="13" font-weight="700" font-variant-numeric="tabular-nums">${mentionPct}%<tspan dx="6" fill="${p.text3}" font-size="11" font-weight="400">${mentions}/${judged}</tspan></text>

  ${top1Cell}

  ${ticks}
  <text x="${W - 14}" y="${yMid + 4}" text-anchor="end" font-family="${MONO}" font-size="11.5" font-variant-numeric="tabular-nums"><tspan fill="${p.text1}" font-weight="700">${bUrls}</tspan><tspan fill="${p.text3}" font-weight="400"> : </tspan><tspan fill="${p.text2}" font-weight="600">${rUrls}</tspan><tspan fill="${p.text3}" font-weight="400"> (${tUrls})</tspan></text>`);
  });

  const yBodyTop = TOP_H + HEAD_H;
  const yFoot = H - FOOT_H;

  const ariaLabel = `NiubiGEO Live Benchmark Telemetry: ${data.total_brands} brands, ${data.total_categories} sectors, ${data.total_cited_urls.toLocaleString('en-US')} cited URLs. ${ariaRows.join(', ')}.`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">
  <defs>
    <clipPath id="outerClip_${theme}">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="4"/>
    </clipPath>
    <pattern id="${hatchId}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="4" height="4" fill="${p.tickRivalFill}" fill-opacity="${theme === 'dark' ? '0.52' : '0.38'}"/>
      <line x1="0" y1="0" x2="0" y2="4" stroke="${p.tickRivalStroke}" stroke-width="1.6"/>
    </pattern>
  </defs>

  <g clip-path="url(#outerClip_${theme})">
    <!-- Main canvas -->
    <rect x="0" y="0" width="${W}" height="${H}" fill="${p.bg}"/>

    <!-- Top status bar + Column header bar + Footer bar fills -->
    <rect x="0" y="0" width="${W}" height="${TOP_H + HEAD_H}" fill="${p.chromeBg}"/>
    <rect x="0" y="${yFoot}" width="${W}" height="${FOOT_H}" fill="${p.chromeBg}"/>

    <!-- Top Telemetry Status Bar -->
    <circle cx="18" cy="${TOP_H / 2}" r="2.5" fill="${p.text1}"/>
    <text x="28" y="${TOP_H / 2 + 3.5}" fill="${p.text1}" font-family="${MONO}" font-size="10.5" font-weight="600" letter-spacing="0.06em">${esc(topLeft)}</text>
    <text x="${W - 14}" y="${TOP_H / 2 + 3.5}" text-anchor="end" fill="${p.text3}" font-family="${MONO}" font-size="10.5" font-weight="600" letter-spacing="0.05em">${esc(topRight)}</text>
    <line x1="0" y1="${TOP_H}" x2="${W}" y2="${TOP_H}" stroke="${p.border}" stroke-width="1"/>

    <!-- Column Headers -->
    <text x="${X_BRAND / 2}" y="${TOP_H + HEAD_H / 2 + 3.5}" text-anchor="middle" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">#</text>
    <text x="${X_BRAND + 14}" y="${TOP_H + HEAD_H / 2 + 3.5}" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">${esc(hBrand)}</text>
    <text x="${X_SECTOR + 14}" y="${TOP_H + HEAD_H / 2 + 3.5}" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">${esc(hSector)}</text>
    <text x="${X_MENTION + 14}" y="${TOP_H + HEAD_H / 2 + 3.5}" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">${esc(hMention)}</text>
    <text x="${X_TOP1 + 14}" y="${TOP_H + HEAD_H / 2 + 3.5}" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">${esc(hTop1)}</text>
    <text x="${X_CITE + 14}" y="${TOP_H + HEAD_H / 2 + 3.5}" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">${esc(hCite)}</text>
    <line x1="0" y1="${yBodyTop}" x2="${W}" y2="${yBodyTop}" stroke="${p.border}" stroke-width="1"/>

    <!-- Vertical 1px Precision Crosshairs (Column Headers through Body) -->
    <line x1="${X_BRAND}" y1="${TOP_H}" x2="${X_BRAND}" y2="${yFoot}" stroke="${p.border}" stroke-width="1"/>
    <line x1="${X_SECTOR}" y1="${TOP_H}" x2="${X_SECTOR}" y2="${yFoot}" stroke="${p.border}" stroke-width="1"/>
    <line x1="${X_MENTION}" y1="${TOP_H}" x2="${X_MENTION}" y2="${yFoot}" stroke="${p.border}" stroke-width="1"/>
    <line x1="${X_TOP1}" y1="${TOP_H}" x2="${X_TOP1}" y2="${yFoot}" stroke="${p.border}" stroke-width="1"/>
    <line x1="${X_CITE}" y1="${TOP_H}" x2="${X_CITE}" y2="${yFoot}" stroke="${p.border}" stroke-width="1"/>

    <!-- 6 Precision Telemetry Rows -->
    ${rowSvgs.join('')}

    <!-- Bottom Legend & Methodology Bar -->
    <line x1="0" y1="${yFoot}" x2="${W}" y2="${yFoot}" stroke="${p.border}" stroke-width="1"/>
    <rect x="16" y="${yFoot + 12}" width="7" height="7" fill="${p.tickBrand}"/>
    <text x="28" y="${yFoot + 19.5}" fill="${p.text2}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.04em">${esc(legendBrand)}</text>

    <rect x="${isZh ? 96 : 112}" y="${yFoot + 13.5}" width="7" height="4" fill="${p.tickNeutral}"/>
    <text x="${isZh ? 108 : 124}" y="${yFoot + 19.5}" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="500" letter-spacing="0.04em">${esc(legendNeutral)}</text>

    <rect x="${isZh ? 174 : 186}" y="${yFoot + 12}" width="7" height="7" fill="url(#${hatchId})"/>
    <text x="${isZh ? 186 : 198}" y="${yFoot + 19.5}" fill="${p.text2}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.04em">${esc(legendRival)}</text>

    <text x="${W - 14}" y="${yFoot + 19.5}" text-anchor="end" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="500" letter-spacing="0.04em">${esc(footRight)}</text>
  </g>

  <!-- Crisp 1px 4px-radius Outer Industrial Frame -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="4" fill="none" stroke="${p.border}" stroke-width="1"/>
</svg>`;
}

for (const theme of ['light', 'dark'] as const) {
  for (const locale of ['en', 'zh'] as const) {
    const svg = renderTelemetryGrid(theme, locale);
    fs.writeFileSync(path.join(NIUBIGEO_OUT, `benchmark-telemetry-${locale}-${theme}.svg`), svg, 'utf8');
  }
}

console.log(
  `Generated 4 monochrome precision telemetry SVGs (${data.total_brands} brands, ${data.total_cited_urls.toLocaleString('en-US')} cited URLs) cleanly!`,
);
