import { SHOCK_SCENARIOS } from '../data/globalEnergyDataset';
import type {
  ComputedCountryResult,
  ModelParameters,
  MonteCarloCountrySummary,
} from '../types/energy';

export function buildBibtexCitation(params: ModelParameters): string {
  const year = 2026;
  const scenario = SHOCK_SCENARIOS[params.shockScenario].shortLabel;
  return `@software{sarkodie_${year}_exergialab_${params.shockScenario},
  author       = {Sarkodie, Samuel Asumadu},
  title        = {{ExergiaLab: Polyglot Global Energy Security, Carnot Exergy MRIO, Hourly ERA5 Dispatch, and Safe-Just Sustainability Framework (v1.1.2-code)} — ${scenario} Calibration},
  year         = ${year},
  publisher    = {Zenodo},
  version      = {v1.1.2-code},
  doi          = {10.5281/zenodo.24768655},
  url          = {https://doi.org/10.5281/zenodo.24768655},
  note         = {Weights w=(${params.w1Fossil.toFixed(2)}, ${params.w2Mineral.toFixed(2)}, ${params.w3Flex.toFixed(2)}), SCC=\\$${params.sccUsdPerTonne}/tCO2, alpha=${params.alphaOvershoot.toFixed(2)}, ERA5=${params.era5.turbineModel}/${params.era5.pvPanelModel}}
}`;
}

/**
 * Wraps an existing SVG element string with publication-ready Nature Energy / Joule
 * 180mm double-column dimensions, clean vector header/footnote, and embedded BibTeX metadata.
 */
export function buildPublicationSvg(
  svgElement: SVGSVGElement,
  title: string,
  subtitle: string,
  params: ModelParameters
): string {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  const vb = svgElement.viewBox.baseVal;
  const origW = vb && vb.width > 0 ? vb.width : svgElement.clientWidth || 720;
  const origH = vb && vb.height > 0 ? vb.height : svgElement.clientHeight || 420;

  // Nature Energy double-column width = 180mm (at 96dpi ~ 680px; we scale cleanly to 1080px vector canvas)
  const canvasW = 1080;
  const headerH = 72;
  const footerH = 44;
  const scale = (canvasW - 48) / origW;
  const innerH = Math.round(origH * scale);
  const canvasH = headerH + innerH + footerH;

  const innerContent = clone.innerHTML;
  const bibtex = buildBibtexCitation(params)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const safeSub = subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${canvasW}" height="${canvasH}" viewBox="0 0 ${canvasW} ${canvasH}" style="background:#ffffff;font-family:'Public Sans',-apple-system,BlinkMacSystemFont,sans-serif;">
  <metadata>
    <bibtex>${bibtex}</bibtex>
  </metadata>
  <rect x="0" y="0" width="${canvasW}" height="${canvasH}" fill="#ffffff" />
  <text x="28" y="32" font-size="18" font-weight="700" fill="#0f172a">${safeTitle}</text>
  <text x="28" y="54" font-size="12" fill="#475569">${safeSub}</text>
  <line x1="28" y1="64" x2="${canvasW - 28}" y2="64" stroke="#e2e8f0" stroke-width="1" />
  <g transform="translate(24, ${headerH}) scale(${scale.toFixed(4)})">
    ${innerContent}
  </g>
  <line x1="28" y1="${canvasH - 36}" x2="${canvasW - 28}" y2="${canvasH - 36}" stroke="#e2e8f0" stroke-width="1" />
  <text x="28" y="${canvasH - 16}" font-size="10.5" font-family="'IBM Plex Mono',monospace" fill="#64748b">
    Source: ExergiaLab (2026) · doi:10.5281/zenodo.24768655 · 180mm Journal Format · Scenario: ${params.shockScenario} · τ<tspan dy="2" font-size="8">CO₂</tspan><tspan dy="-2">=$${params.sccUsdPerTonne}/tCO₂</tspan> · BibTeX in SVG metadata
  </text>
</svg>`;
}

export function downloadSvgString(filename: string, svgString: string): void {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * CRC-32 helper for injecting an authentic PNG pHYs chunk (300 DPI = 11811 px/meter).
 */
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Injects a standard PNG pHYs chunk declaring exact 300 DPI (11811 pixels per meter)
 * immediately after IHDR so LaTeX, Illustrator, and journal production systems read 300 DPI.
 */
function injectPng300DpiMetadata(pngBytes: Uint8Array): Uint8Array {
  const ppm = 11811; // 300 DPI = 300 / 0.0254 = 11811.02 px/m
  // 8-byte PNG signature + 25-byte IHDR chunk = 33 bytes
  if (pngBytes.length < 33) return pngBytes;

  const physChunk = new Uint8Array(21);
  const view = new DataView(physChunk.buffer);
  view.setUint32(0, 9); // payload length = 9 bytes
  physChunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  view.setUint32(8, ppm); // X pixels per unit
  view.setUint32(12, ppm); // Y pixels per unit
  physChunk[16] = 1; // unit specifier: 1 = meter
  const crc = crc32(physChunk.subarray(4, 17));
  view.setUint32(17, crc);

  const out = new Uint8Array(pngBytes.length + physChunk.length);
  out.set(pngBytes.subarray(0, 33), 0);
  out.set(physChunk, 33);
  out.set(pngBytes.subarray(33), 33 + physChunk.length);
  return out;
}

/**
 * Rasterizes any publication SVG string to a pure-white 300-DPI PNG Blob with pHYs metadata.
 */
export async function renderSvgToPng300DpiBlob(
  svgString: string,
  targetWidth = 2126
): Promise<Blob> {
  const widthMatch = svgString.match(/width="(\d+)"/);
  const heightMatch = svgString.match(/height="(\d+)"/);
  const svgW = widthMatch ? Number(widthMatch[1]) : 1080;
  const svgH = heightMatch ? Number(heightMatch[1]) : 640;
  const targetHeight = Math.round((svgH / svgW) * targetWidth);

  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (err) => reject(err);
      img.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const rawBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png');
    });
    const rawBuf = new Uint8Array(await rawBlob.arrayBuffer());
    const withDpi = injectPng300DpiMetadata(rawBuf);
    return new Blob([withDpi.buffer as ArrayBuffer], { type: 'image/png' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Renders a publication SVG to a crisp 300-DPI PNG (default 2126px wide = 180mm @ 300 DPI).
 */
export async function downloadPng300Dpi(
  filename: string,
  svgString: string,
  targetWidth = 2126
): Promise<void> {
  const blob = await renderSvgToPng300DpiBlob(svgString, targetWidth);
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Generates a ready-to-compile LaTeX booktabs summary table including Monte Carlo 95% Rank CIs.
 */
export function generateLatexBooktabsTable(
  results: ComputedCountryResult[],
  mcMap: Map<string, MonteCarloCountrySummary>,
  params: ModelParameters
): string {
  const sorted = [...results].sort((a, b) => b.deEsi - a.deEsi);
  const rows = sorted
    .map((r) => {
      const mc = mcMap.get(r.iso3);
      const deRankStr = mc ? `${mc.deRankMedian} [${mc.deRankLow95}--${mc.deRankHigh95}]` : '--';
      const sjRankStr = mc ? `${mc.sjRankMedian} [${mc.sjRankLow95}--${mc.sjRankHigh95}]` : '--';
      const safeLatexName = r.name.replace(/&/g, '\\&');
      return `    ${safeLatexName} (${r.iso3}) & ${r.deEsi.toFixed(3)} & ${deRankStr} & ${r.sFossil.toFixed(2)} & ${r.sMineral.toFixed(2)} & ${r.sFlex.toFixed(2)} & ${r.sjEsi.toFixed(3)} & ${sjRankStr} & ${(r.tTca * 100).toFixed(1)}\\% \\\\`;
    })
    .join('\n');

  return `% Auto-generated by ExergiaLab Replication Pack (requires \\usepackage{booktabs})
\\begin{table}[htbp]
  \\centering
  \\caption{Dual-Era Energy Security (DE-ESI) and Safe \\& Just Sustainability (SJ-ESI) Scores with 95\\% Monte Carlo Rank Confidence Intervals (${SHOCK_SCENARIOS[params.shockScenario].label})}
  \\label{tab:exergialab_indices_${params.shockScenario}}
  \\resizebox{\\textwidth}{!}{%
  \\begin{tabular}{lcccccccc}
    \\toprule
    Economy & DE-ESI & DE Rank [95\\% CI] & $S_{\\text{fos}}$ & $S_{\\text{min}}$ & $S_{\\text{flex}}$ & SJ-ESI & SJ Rank [95\\% CI] & $T_{\\text{tca}}$ \\\\
    \\midrule
${rows}
    \\bottomrule
  \\end{tabular}%
  }
  \\begin{flushleft}
  \\footnotesize \\textit{Notes:} Non-compensatory geometric aggregation with weights $w=(${params.w1Fossil.toFixed(1)}, ${params.w2Mineral.toFixed(1)}, ${params.w3Flex.toFixed(1)})$, $\\lambda=${params.lambdaFlex.toFixed(2)}$, $\\alpha=${params.alphaOvershoot.toFixed(2)}$, $\\text{SCC}=\\$${params.sccUsdPerTonne}/\\text{tCO}_2$. Rank 95\\% confidence intervals propagate Bayesian balance variance, chokepoint risk variance, and grid reliability uncertainty across $N=250$ Monte Carlo draws.
  \\end{flushleft}
\\end{table}
`;
}

/**
 * Generates a clean, self-contained embeddable SVG Country Transition Scorecard
 * for policy briefs, think tanks, and journalism.
 */
export function buildCountryScorecardSvg(
  r: ComputedCountryResult,
  mc: MonteCarloCountrySummary | undefined,
  params: ModelParameters
): string {
  const pillars = [
    { name: 'Fossil Security', sym: 'S', sub: 'fos', val: r.sFossil, color: '#1d4ed8' },
    { name: 'Mineral Security', sym: 'S', sub: 'min', val: r.sMineral, color: '#0f766e' },
    { name: 'Grid Flexibility', sym: 'S', sub: 'flex', val: r.sFlex, color: '#334155' },
    { name: 'Safe Boundary', sym: 'E', sub: 'safe', val: r.eSafe, color: '#15803d' },
    { name: 'Energy Justice', sym: 'J', sub: 'just', val: r.jJust, color: '#d97706' },
    { name: 'True-Cost Eff.', sym: 'T', sub: 'tca', val: r.tTca, color: '#be123c' },
  ];

  const barsSvg = pillars
    .map((p, i) => {
      const y = 178 + i * 28;
      const barW = Math.round(p.val * 240);
      return `
  <text x="24" y="${y + 12}" font-size="11" fill="#334155">${p.name} (<tspan font-family="Georgia,serif" font-style="italic">${p.sym}</tspan><tspan dy="2.5" font-size="8" font-family="Georgia,serif">${p.sub}</tspan><tspan dy="-2.5">)</tspan></text>
  <rect x="195" y="${y + 2}" width="240" height="12" rx="2" fill="#f1f5f9" />
  <rect x="195" y="${y + 2}" width="${barW}" height="12" rx="2" fill="${p.color}" />
  <text x="445" y="${y + 12}" font-size="11" font-family="'IBM Plex Mono',monospace" font-weight="600" fill="#0f172a">${(p.val * 100).toFixed(1)}</text>`;
    })
    .join('');

  const deRank = mc ? `Rank #${mc.deRankMedian} [95% CI: ${mc.deRankLow95}–${mc.deRankHigh95}]` : 'Harmonized 2025';
  const sjRank = mc ? `Rank #${mc.sjRankMedian} [95% CI: ${mc.sjRankLow95}–${mc.sjRankHigh95}]` : 'Harmonized 2025';
  const gapStr = `${r.fossilMineralGap >= 0 ? '+' : ''}${r.fossilMineralGap.toFixed(3)}`;

  const xmlName = r.name.replace(/&/g, '&amp;');
  const xmlRegion = r.regionGroup.replace(/&/g, '&amp;');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="520" height="392" viewBox="0 0 520 392" style="background:#ffffff;font-family:'Public Sans',-apple-system,sans-serif;">
  <rect x="0.5" y="0.5" width="519" height="391" rx="8" fill="#ffffff" stroke="#cbd5e1" />
  <text x="24" y="34" font-size="18" font-weight="700" fill="#0f172a">${xmlName} (${r.iso3}) — Energy Transition Scorecard</text>
  <text x="24" y="54" font-size="11.5" fill="#64748b">${xmlRegion} · ${r.incomeGroup} Income · TPES ${r.bayesianPosteriorEj.toFixed(2)} EJ [95% CI: ${r.bayesianCiLowEj.toFixed(1)}–${r.bayesianCiHighEj.toFixed(1)}]</text>
  <line x1="24" y1="68" x2="496" y2="68" stroke="#e2e8f0" />

  <text x="24" y="92" font-size="11" fill="#64748b">Dual-Era Security (DE-ESI)</text>
  <text x="24" y="122" font-size="28" font-family="'IBM Plex Mono',monospace" font-weight="700" fill="#0f172a">${r.deEsi.toFixed(3)}</text>
  <text x="24" y="140" font-size="10.5" font-family="'IBM Plex Mono',monospace" fill="#1d4ed8">${deRank}</text>

  <text x="195" y="92" font-size="11" fill="#64748b">Safe &amp; Just Index (SJ-ESI)</text>
  <text x="195" y="122" font-size="28" font-family="'IBM Plex Mono',monospace" font-weight="700" fill="#0f172a">${r.sjEsi.toFixed(3)}</text>
  <text x="195" y="140" font-size="10.5" font-family="'IBM Plex Mono',monospace" fill="#0f766e">${sjRank}</text>

  <text x="366" y="92" font-size="11" fill="#64748b">Fossil–Mineral Gap</text>
  <text x="366" y="122" font-size="22" font-family="'IBM Plex Mono',monospace" font-weight="700" fill="#0f172a">${gapStr}</text>
  <text x="366" y="140" font-size="10.5" font-family="'IBM Plex Mono',monospace" fill="#64748b">Dunkelflaute ${(r.dunkelflauteShare * 100).toFixed(1)}%</text>

  <line x1="24" y1="158" x2="496" y2="158" stroke="#e2e8f0" />
  ${barsSvg}
  <line x1="24" y1="354" x2="496" y2="354" stroke="#e2e8f0" />
  <text x="24" y="375" font-size="10" font-family="'IBM Plex Mono',monospace" fill="#64748b">ExergiaLab Open Databank · SCC=$${params.sccUsdPerTonne}/tCO₂ · SAIDI ${r.saidiHours.toFixed(2)} h/yr</text>
</svg>`;
}

export function buildScorecardEmbedHtml(
  r: ComputedCountryResult,
  mc: MonteCarloCountrySummary | undefined,
  params: ModelParameters,
  shareUrl: string
): string {
  const svg = buildCountryScorecardSvg(r, mc, params);
  return `<!-- ExergiaLab Country Transition Scorecard Embed (${r.iso3}) -->
<figure style="max-width:520px;margin:0 auto;font-family:system-ui,-apple-system,sans-serif;">
  ${svg}
  <figcaption style="margin-top:8px;font-size:12px;color:#475569;text-align:right;">
    Interactive model: <a href="${shareUrl}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;">Open ${r.name} in ExergiaLab</a>
  </figcaption>
</figure>`;
}
