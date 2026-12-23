#!/usr/bin/env node
/**
 * Deterministic SVG generator for the NiubiGEO Monochrome Precision Telemetry Grid
 * (Vercel / Linear / Bloomberg industrial telemetry aesthetic).
 *
 * Design invariants:
 *   - Strictly monochrome zinc/obsidian palette (#09090B, #FAFAFA, #E4E4E7, #222226)
 *   - 4px industrial outer corner radius, zero shadows, full-bleed 1px crosshairs
 *   - Zero fake brand icons (clean monospace 01-06 index + bold name + mono domain)
 *   - 32-segment vertical micro-tick meter (2px x 10px, 2px gap, 0px radius)
 *   - Native SVG <tspan> + tabular-nums for zero font overlap across OSes
 *   - Official latest NiubiGEO n/b/o/e/g vector emblem on the awesome-geo-benchmarks banner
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
const AWESOME_OUT = process.argv[4] || path.join(SCRATCH_ROOT, 'awesome-geo-benchmarks', 'assets');

fs.mkdirSync(NIUBIGEO_OUT, { recursive: true });
fs.mkdirSync(AWESOME_OUT, { recursive: true });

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
  { idx: '01', key: 'shopify', slug: 'shopify-ai-visibility', sectorEn: 'Commerce', sectorZh: '电商与支付' },
  { idx: '02', key: 'profound', slug: 'profound-ai-visibility', sectorEn: 'GEO Tools', sectorZh: 'GEO 工具' },
  { idx: '03', key: 'figma', slug: 'figma-ai-visibility', sectorEn: 'Design', sectorZh: '产品与设计' },
  { idx: '04', key: 'supabase', slug: 'supabase-ai-visibility', sectorEn: 'DevTools', sectorZh: '开发者工具' },
  { idx: '05', key: 'cursor', slug: 'cursor-ai-visibility', sectorEn: 'DevTools', sectorZh: '开发者工具' },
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
    ? 'CHATGPT + PERPLEXITY    [查看全部 34 品牌 ↗]'
    : 'CHATGPT + PERPLEXITY    [EXPLORE ALL 34 ↗]';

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

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(
    'NiubiGEO Live Benchmark Telemetry: 34 brands, 9 sectors, 6,694 cited URLs. Shopify 100.0% mention / 53.8% #1 (44:152), Profound 83.3% / 50.0% (27:156), Figma 100.0% / 50.0% (50:159), Supabase 80.0% / 30.0% (50:106), Cursor 50.0% / 17.9% (46:147), Ahrefs 88.5% / 7.7% (21:140).',
  )}">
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

/** Monochrome Precision Telemetry Header for Albert-Weasker/awesome-geo-benchmarks (official n/b/o/e/g mark) */
function renderAwesomeTelemetryBanner(theme: Theme): string {
  const p = PALETTE[theme];
  const W = 880;
  const H = 104;
  const tileSize = 48;
  const pad = tileSize * 0.16;
  const scale = (tileSize - pad * 2) / 642;

  // 48-tick monochrome category density strip along the bottom
  const N = 64;
  const ticks: string[] = [];
  for (let i = 0; i < N; i++) {
    const x = 20 + i * 13.2;
    const h = i % 8 === 0 ? 7 : i % 4 === 0 ? 5 : 3;
    const fill = i % 8 === 0 ? p.text1 : i % 4 === 0 ? p.text3 : p.border;
    ticks.push(`<rect x="${x.toFixed(1)}" y="${92 - h}" width="2" height="${h}" fill="${fill}"/>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Awesome GEO &amp; AI Visibility Benchmarks: 34 brands, 9 sectors, 6,694 cited external URLs">
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="4" fill="${p.bg}" stroke="${p.border}" stroke-width="1"/>

  <!-- Official NiubiGEO n/b/o/e/g Monochrome Emblem -->
  <g transform="translate(20, 18)">
    <rect width="${tileSize}" height="${tileSize}" rx="4" fill="${p.emblemTile}" stroke="${p.emblemBorder}" stroke-width="1"/>
    <g transform="translate(${pad.toFixed(2)}, ${pad.toFixed(2)}) scale(${scale.toFixed(6)})" fill="${p.emblemFill}">
      <path d="M 170.50 63.95 C 247.29 60.67 310.23 123.86 307.10 200.50 L 307.10 229.30 C 283.22 228.76 264.48 233.11 241.60 241.60 L 241.60 206.50 C 241.88 167.32 210.25 133.45 170.50 134.30 C 130.70 134.03 98.58 167.27 97.55 206.50 L 97.55 290.75 L 31.95 290.75 L 31.95 202.50 C 30.42 125.88 95.35 65.09 170.50 63.95 Z"/>
      <path d="M 349.95 16.95 L 415.10 16.95 L 415.20 192.50 C 415.69 233.25 445.15 272.91 488.50 272.20 C 520.58 272.48 547.94 246.93 547.95 214.50 C 547.44 182.62 521.24 157.34 489.50 157.20 C 468.91 157.13 450.69 164.44 434.30 177.80 L 434.30 108.40 C 453.60 99.37 471.82 94.04 492.50 93.10 C 562.85 90.26 614.69 145.49 614.90 214.50 C 615.38 282.22 563.08 337.97 494.50 337.00 C 420.75 337.23 354.35 263.70 349.95 192.50 L 349.95 16.95 Z"/>
      <path fill-rule="evenodd" d="M 297.95 256.02 C 354.29 256.02 399.97 302.00 399.97 358.72 C 399.97 415.44 354.29 461.42 297.95 461.42 C 241.61 461.42 195.93 415.44 195.93 358.72 C 195.93 302.00 241.61 256.02 297.95 256.02 Z M 297.92 310.26 C 324.53 310.26 346.10 331.74 346.10 358.24 C 346.10 384.74 324.53 406.22 297.92 406.22 C 271.31 406.22 249.74 384.74 249.74 358.24 C 249.74 331.74 271.31 310.26 297.92 310.26 Z"/>
      <path d="M 168.90 342.45 L 168.90 403.20 C 137.09 403.63 98.03 420.70 92.30 458.35 L 192.40 458.90 L 192.40 510.15 L 106.25 510.15 C 129.50 538.50 161.00 549.50 193.50 549.10 C 216.55 548.46 238.91 544.06 260.90 534.35 L 260.90 593.20 C 234.74 606.42 206.69 613.14 177.50 613.05 C 97.31 614.54 28.14 553.00 27.25 471.50 C 26.09 394.47 94.06 338.00 168.90 342.45 Z"/>
      <path d="M 396.95 463.70 C 403.49 409.42 449.01 370.43 501.50 369.90 C 566.42 368.82 616.28 421.77 612.60 486.50 C 606.82 564.54 544.69 623.27 466.50 625.10 C 386.18 628.62 317.36 571.52 319.50 487.85 L 385.10 487.85 C 384.12 531.50 421.68 562.85 463.50 561.90 C 504.27 561.98 545.77 532.13 548.40 489.50 C 550.11 461.89 529.20 436.65 501.50 434.10 C 480.17 432.34 460.01 442.95 450.30 463.70 L 396.95 463.70 Z"/>
    </g>
  </g>

  <text x="82" y="39" fill="${p.text1}" font-family="${SANS}" font-size="18" font-weight="700" letter-spacing="-0.02em">Awesome GEO &amp; AI Visibility Benchmarks</text>
  <text x="82" y="59" fill="${p.text3}" font-family="${MONO}" font-size="11" font-weight="500" letter-spacing="0.02em">CHATGPT + PERPLEXITY · 15 UNBRANDED PROMPTS / BRAND · DEC 2026</text>

  <line x1="560" y1="16" x2="560" y2="68" stroke="${p.border}" stroke-width="1"/>
  <text x="576" y="34" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">BRANDS</text>
  <text x="576" y="61" fill="${p.text1}" font-family="${MONO}" font-size="22" font-weight="700" font-variant-numeric="tabular-nums">${data.total_brands}</text>

  <line x1="654" y1="16" x2="654" y2="68" stroke="${p.border}" stroke-width="1"/>
  <text x="670" y="34" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">SECTORS</text>
  <text x="670" y="61" fill="${p.text1}" font-family="${MONO}" font-size="22" font-weight="700" font-variant-numeric="tabular-nums">${data.total_categories}</text>

  <line x1="754" y1="16" x2="754" y2="68" stroke="${p.border}" stroke-width="1"/>
  <text x="770" y="34" fill="${p.text3}" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="0.06em">CITED URLS</text>
  <text x="770" y="61" fill="${p.text1}" font-family="${MONO}" font-size="22" font-weight="700" font-variant-numeric="tabular-nums">${data.total_cited_urls.toLocaleString('en-US')}</text>

  <!-- Precision Monochrome Ruler Ticks -->
  ${ticks.join('')}
</svg>`;
}

for (const theme of ['light', 'dark'] as const) {
  for (const locale of ['en', 'zh'] as const) {
    const svg = renderTelemetryGrid(theme, locale);
    fs.writeFileSync(path.join(NIUBIGEO_OUT, `benchmark-telemetry-${locale}-${theme}.svg`), svg, 'utf8');
  }
  const banner = renderAwesomeTelemetryBanner(theme);
  fs.writeFileSync(path.join(AWESOME_OUT, `banner-telemetry-${theme}.svg`), banner, 'utf8');
}

console.log('Generated 6 monochrome precision telemetry SVGs cleanly!');
