import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FileText, Presentation, X } from 'lucide-react';
import { triggerTextDownload } from '../engine/codeGenerator';
import { buildBibtexCitation } from '../engine/publicationExport';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type {
  ComputedCountryResult,
  CountryEnergyProfile,
  ModelParameters,
  MonteCarloCountrySummary,
} from '../types/energy';

interface PolicyBriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  country: CountryEnergyProfile | undefined;
  result: ComputedCountryResult | undefined;
  mcSummary: MonteCarloCountrySummary | undefined;
  allResults: ComputedCountryResult[];
  params: ModelParameters;
}

function xmlEsc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildRadarSvg(r: ComputedCountryResult): string {
  const axes = [
    { label: 'S_fos', val: r.sFossil },
    { label: 'S_min', val: r.sMineral },
    { label: 'S_flex', val: r.sFlex },
    { label: 'E_safe', val: r.eSafe },
    { label: 'J_just', val: r.jJust },
    { label: 'T_tca', val: r.tTca },
  ];
  const cx = 160;
  const cy = 140;
  const maxR = 96;
  const rings = [0.25, 0.5, 0.75, 1.0]
    .map((f) => {
      const pts = axes
        .map((_, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
          return `${(cx + Math.cos(a) * maxR * f).toFixed(1)},${(cy + Math.sin(a) * maxR * f).toFixed(1)}`;
        })
        .join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#cbd5e1" stroke-width="1"/>`;
    })
    .join('\n');

  const dataPts = axes
    .map((ax, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
      const rad = Math.max(0.05, Math.min(1, ax.val)) * maxR;
      return `${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`;
    })
    .join(' ');

  const labels = axes
    .map((ax, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
      const lx = cx + Math.cos(a) * (maxR + 24);
      const ly = cy + Math.sin(a) * (maxR + 18);
      return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#1e293b" font-weight="600">${ax.label} (${ax.val.toFixed(2)})</text>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="280" viewBox="0 0 320 280">
    ${rings}
    <polygon points="${dataPts}" fill="#1d4ed8" fill-opacity="0.22" stroke="#1d4ed8" stroke-width="2.2"/>
    ${labels}
  </svg>`;
}

export function PolicyBriefModal({
  isOpen,
  onClose,
  country,
  result,
  mcSummary,
  allResults,
  params,
}: PolicyBriefModalProps) {
  const [copiedApa, setCopiedApa] = useState(false);
  const [downloadingSlides, setDownloadingSlides] = useState(false);
  const dialogRef = useAccessibleModal(isOpen && Boolean(result), onClose);

  const ranks = useMemo(() => {
    if (!result) return { deRank: 1, sjRank: 1, total: allResults.length };
    const byDe = [...allResults].sort((a, b) => b.deEsi - a.deEsi);
    const bySj = [...allResults].sort((a, b) => b.sjEsi - a.sjEsi);
    return {
      deRank: byDe.findIndex((r) => r.iso3 === result.iso3) + 1,
      sjRank: bySj.findIndex((r) => r.iso3 === result.iso3) + 1,
      total: allResults.length,
    };
  }, [allResults, result]);

  const apaCitation = useMemo(() => {
    if (!result) return '';
    return `ExergiaLab Consortium (2026). Dual-Era Energy Security & Safe-and-Just Sustainability Profile: ${result.name} (${result.iso3}) [Scenario: ${params.shockScenario}, SCC = $${params.sccUsdPerTonne}/tCO2]. ExergiaLab Databank v2.0. https://doi.org/10.5281/zenodo.exergialab.2026`;
  }, [result, params]);

  const bibtex = useMemo(() => buildBibtexCitation(params), [params]);

  const markdownBrief = useMemo(() => {
    if (!country || !result) return '';
    const minerals = country.mineralSupply
      .map(
        (m) =>
          `- **${m.mineral.replace('_', ' ')}**: Pipeline share ${(m.pipelineShare * 100).toFixed(0)}%, IDR ${(m.idr * 100).toFixed(0)}%, Top corridor: ${m.partners[0]?.partnerName ?? 'Global'} via ${m.partners[0]?.chokepointName ?? 'Maritime'} (ρ = ${m.partners[0]?.chokepointRisk.toFixed(2) ?? '0.30'})`
      )
      .join('\n');

    return `# ExergiaLab Policy Brief: ${result.name} (${result.iso3})
**Region:** ${result.regionGroup} · **Income Tier:** ${result.incomeGroup} · **Scenario:** \`${params.shockScenario}\`
**Calibration:** SCC = $${params.sccUsdPerTonne}/tCO₂, PM₂.₅ shadow = $${params.pm25ShadowUsdPerKg}/kg, Overshoot α = ${params.alphaOvershoot.toFixed(2)}

---

## 1. Executive KPI Strip
| Indicator | Score | Global Standing |
|---|---:|---:|
| **DE-ESI (Dual-Era Security)** | **${result.deEsi.toFixed(3)}** | #${ranks.deRank} / ${ranks.total}${mcSummary ? ` (95% CI [#${mcSummary.deRankLow95}–#${mcSummary.deRankHigh95}])` : ''} |
| **SJ-ESI (Safe & Just Sustainability)** | **${result.sjEsi.toFixed(3)}** | #${ranks.sjRank} / ${ranks.total}${mcSummary ? ` (95% CI [#${mcSummary.sjRankLow95}–#${mcSummary.sjRankHigh95}])` : ''} |
| **Fossil–Mineral Gap (S_fos − S_min)** | **${result.fossilMineralGap >= 0 ? '+' : ''}${result.fossilMineralGap.toFixed(3)}** | ${result.fossilMineralGap >= 0 ? 'Mineral-bottleneck dominant' : 'Legacy fossil-import dominant'} |
| **Bayesian TPES Posterior** | **${result.bayesianPosteriorEj.toFixed(2)} EJ** | 95% CI [${result.bayesianCiLowEj.toFixed(2)}, ${result.bayesianCiHighEj.toFixed(2)}] (±${result.bayesianRelativeUncertaintyPct.toFixed(1)}%) |

## 2. Six-Pillar Structural Decomposition
- **Fossil Supply Security ($S_{\\text{fos}}$):** ${result.sFossil.toFixed(3)}
- **Clean-Tech Mineral Security ($S_{\\text{min}}$):** ${result.sMineral.toFixed(3)}
- **Grid Flexibility & SAIDI ($S_{\\text{flex}}$):** ${result.sFlex.toFixed(3)} (SAIDI: ${result.saidiHours.toFixed(2)} hrs/yr · Dunkelflaute share: ${(result.dunkelflauteShare * 100).toFixed(1)}%)
- **Planetary Boundary Compliance ($E_{\\text{safe}}$):** ${result.eSafe.toFixed(3)}
- **Energy Justice & Affordability ($J_{\\text{just}}$):** ${result.jJust.toFixed(3)} (Access: ${(result.accUniversal * 100).toFixed(1)}%)
- **True-Cost Accounting Efficiency ($T_{\\text{tca}}$):** ${(result.tTca * 100).toFixed(1)}% (Unpriced externality: $${result.externalityUsdMwh.toFixed(1)}/MWh)

## 3. Critical Mineral Chokepoints & Exposure
${minerals}

## 4. Citation (APA & BibTeX)
**APA:** ${apaCitation}

\`\`\`bibtex
${bibtex}
\`\`\`
`;
  }, [country, result, mcSummary, ranks, params, apaCitation, bibtex]);

  if (!isOpen || !country || !result) return null;

  const handleDownloadPrintableHtml = () => {
    const radar = buildRadarSvg(result);
    const mineralRows = country.mineralSupply
      .map(
        (m) => `<tr>
          <td>${xmlEsc(m.mineral.replace('_', ' '))}</td>
          <td>${(m.pipelineShare * 100).toFixed(0)}%</td>
          <td>${(m.idr * 100).toFixed(0)}%</td>
          <td>${xmlEsc(m.partners[0]?.partnerName ?? 'Global')} (${xmlEsc(m.partners[0]?.chokepointName ?? 'Maritime')})</td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>ExergiaLab Policy Brief — ${xmlEsc(result.name)} (${xmlEsc(result.iso3)})</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: Georgia, serif; color: #0f172a; max-width: 780px; margin: 0 auto; padding: 24px; line-height: 1.5; }
  .eyebrow { font-family: system-ui, sans-serif; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #9a7332; font-weight: 700; }
  h1 { margin: 6px 0 4px; font-size: 26px; }
  h2 { font-family: system-ui, sans-serif; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; margin-top: 22px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0; font-family: system-ui, sans-serif; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; background: #f8fafc; }
  .kpi .lbl { font-size: 10px; color: #475569; text-transform: uppercase; }
  .kpi .val { font-size: 20px; font-weight: 700; font-family: monospace; margin-top: 2px; }
  .grid2 { display: grid; grid-template-columns: 1fr 330px; gap: 20px; align-items: center; }
  table { width: 100%; border-collapse: collapse; font-family: system-ui, sans-serif; font-size: 12px; margin-top: 8px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
  th { background: #f8fafc; font-weight: 600; }
  .cite { font-family: monospace; font-size: 10.5px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; white-space: pre-wrap; }
  .page-break { page-break-before: always; }
</style>
</head>
<body>
  <div class="eyebrow">ExergiaLab 2-Page Executive Policy Brief · Print or Save as PDF (Ctrl/Cmd+P)</div>
  <h1>${xmlEsc(result.name)} (${xmlEsc(result.iso3)}) — Dual-Era Energy Transition Assessment</h1>
  <p style="font-family:system-ui,sans-serif;font-size:12px;color:#475569;">Region: ${xmlEsc(result.regionGroup)} · Scenario: ${xmlEsc(params.shockScenario)} · SCC $${params.sccUsdPerTonne}/tCO₂ · PM₂.₅ $${params.pm25ShadowUsdPerKg}/kg</p>
  <div class="kpis">
    <div class="kpi"><div class="lbl">DE-ESI Security</div><div class="val" style="color:#1d4ed8">${result.deEsi.toFixed(3)}</div><div class="lbl">Rank #${ranks.deRank}/${ranks.total}</div></div>
    <div class="kpi"><div class="lbl">SJ-ESI Sustainability</div><div class="val" style="color:#0f766e">${result.sjEsi.toFixed(3)}</div><div class="lbl">Rank #${ranks.sjRank}/${ranks.total}</div></div>
    <div class="kpi"><div class="lbl">True-Cost Eff.</div><div class="val">${(result.tTca * 100).toFixed(1)}%</div><div class="lbl">+$${result.externalityUsdMwh.toFixed(0)}/MWh ext.</div></div>
    <div class="kpi"><div class="lbl">Bayesian TPES</div><div class="val">${result.bayesianPosteriorEj.toFixed(1)} EJ</div><div class="lbl">±${result.bayesianRelativeUncertaintyPct.toFixed(1)}% CI</div></div>
  </div>
  <h2>1. Structural 6-Pillar Diagnosis</h2>
  <div class="grid2">
    <table>
      <thead><tr><th>Pillar</th><th>Score</th><th>Diagnostic</th></tr></thead>
      <tbody>
        <tr><td>Fossil Supply Security (S_fos)</td><td>${result.sFossil.toFixed(3)}</td><td>Risk index ${result.rFossilTotal.toFixed(3)}</td></tr>
        <tr><td>Critical Mineral Security (S_min)</td><td>${result.sMineral.toFixed(3)}</td><td>Risk index ${result.rMineralTotal.toFixed(3)}</td></tr>
        <tr><td>Grid Flexibility &amp; Reliability (S_flex)</td><td>${result.sFlex.toFixed(3)}</td><td>SAIDI ${result.saidiHours.toFixed(1)} h/yr</td></tr>
        <tr><td>Planetary Boundary Safe (E_safe)</td><td>${result.eSafe.toFixed(3)}</td><td>Overshoot ${result.overshootIndex.toFixed(3)}</td></tr>
        <tr><td>Energy Justice &amp; Access (J_just)</td><td>${result.jJust.toFixed(3)}</td><td>Access ${(result.accUniversal * 100).toFixed(1)}%</td></tr>
        <tr><td>True-Cost Efficiency (T_tca)</td><td>${result.tTca.toFixed(3)}</td><td>Ext. $${result.externalityUsdMwh.toFixed(1)}/MWh</td></tr>
      </tbody>
    </table>
    <div>${radar}</div>
  </div>
  <div class="page-break"></div>
  <h2>2. Critical Mineral Supply-Chain Chokepoints</h2>
  <table>
    <thead><tr><th>Mineral</th><th>Pipeline Share</th><th>Import Dep. (IDR)</th><th>Primary Corridor &amp; Chokepoint</th></tr></thead>
    <tbody>${mineralRows}</tbody>
  </table>
  <h2>3. Formal Attribution &amp; Reproducibility</h2>
  <p style="font-size:12px;"><strong>APA:</strong> ${xmlEsc(apaCitation)}</p>
  <pre class="cite">${xmlEsc(bibtex)}</pre>
</body>
</html>`;

    triggerTextDownload(
      `exergialab_policy_brief_${result.iso3}_${params.shockScenario}.html`,
      html,
      'text/html'
    );
  };

  const handleDownloadSlideBundleZip = async () => {
    setDownloadingSlides(true);
    try {
      const zip = new JSZip();
      const radar = buildRadarSvg(result);
      const slideHeader = (num: number, title: string) =>
        `<rect width="1280" height="720" fill="#ffffff"/><rect width="1280" height="10" fill="#b08d57"/><text x="56" y="54" font-family="Public Sans, system-ui, sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#9a7332">EXERGIALAB POLICY SLIDE ${num}/5 · ${xmlEsc(result.name.toUpperCase())} (${xmlEsc(result.iso3)})</text><text x="56" y="106" font-family="Newsreader, Georgia, serif" font-size="38" font-weight="700" fill="#0f172a">${xmlEsc(title)}</text><line x1="56" y1="128" x2="1224" y2="128" stroke="#e2e8f0" stroke-width="2"/>`;
      const slideFooter = `<line x1="56" y1="658" x2="1224" y2="658" stroke="#e2e8f0" stroke-width="1.5"/><text x="56" y="688" font-family="IBM Plex Mono, monospace" font-size="13" fill="#64748b">ExergiaLab Databank v2.0 · Scenario: ${xmlEsc(params.shockScenario)} · DOI 10.5281/zenodo.exergialab.2026</text>`;

      const slide1 = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
        <rect width="1280" height="720" fill="#0b1324"/><rect width="1280" height="12" fill="#b08d57"/>
        <text x="80" y="180" font-family="Public Sans, system-ui, sans-serif" font-size="18" font-weight="700" letter-spacing="3" fill="#d4af6a">EXERGIALAB COUNTRY TRANSITION BRIEFING</text>
        <text x="80" y="275" font-family="Newsreader, Georgia, serif" font-size="68" font-weight="700" fill="#ffffff">${xmlEsc(result.name)} (${xmlEsc(result.iso3)})</text>
        <text x="80" y="340" font-family="Public Sans, system-ui, sans-serif" font-size="24" fill="#cbd5e1">Dual-Era Energy Security, Mineral Chokepoints &amp; Safe-and-Just Sustainability</text>
        <text x="80" y="450" font-family="IBM Plex Mono, monospace" font-size="22" fill="#93c5fd">DE-ESI: ${result.deEsi.toFixed(3)} (#${ranks.deRank}/${ranks.total})   ·   SJ-ESI: ${result.sjEsi.toFixed(3)} (#${ranks.sjRank}/${ranks.total})</text>
        <text x="80" y="630" font-family="IBM Plex Mono, monospace" font-size="15" fill="#94a3b8">Scenario: ${xmlEsc(params.shockScenario)} · SCC $${params.sccUsdPerTonne}/tCO2 · DOI 10.5281/zenodo.exergialab.2026</text>
      </svg>`;

      const slide2 = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
        ${slideHeader(2, 'Executive KPI Strip & Bayesian Uncertainty')}
        <rect x="56" y="170" width="270" height="210" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
        <text x="80" y="212" font-family="Public Sans, sans-serif" font-size="16" fill="#475569">DE-ESI SECURITY</text>
        <text x="80" y="288" font-family="IBM Plex Mono, monospace" font-size="52" font-weight="700" fill="#1d4ed8">${result.deEsi.toFixed(3)}</text>
        <text x="80" y="340" font-family="IBM Plex Mono, monospace" font-size="18" fill="#334155">Rank #${ranks.deRank} of ${ranks.total}</text>

        <rect x="354" y="170" width="270" height="210" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
        <text x="378" y="212" font-family="Public Sans, sans-serif" font-size="16" fill="#475569">SJ-ESI SUSTAINABILITY</text>
        <text x="378" y="288" font-family="IBM Plex Mono, monospace" font-size="52" font-weight="700" fill="#0f766e">${result.sjEsi.toFixed(3)}</text>
        <text x="378" y="340" font-family="IBM Plex Mono, monospace" font-size="18" fill="#334155">Rank #${ranks.sjRank} of ${ranks.total}</text>

        <rect x="652" y="170" width="270" height="210" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
        <text x="676" y="212" font-family="Public Sans, sans-serif" font-size="16" fill="#475569">TRUE-COST EFFICIENCY</text>
        <text x="676" y="288" font-family="IBM Plex Mono, monospace" font-size="52" font-weight="700" fill="#9f1d35">${(result.tTca * 100).toFixed(0)}%</text>
        <text x="676" y="340" font-family="IBM Plex Mono, monospace" font-size="18" fill="#334155">+$${result.externalityUsdMwh.toFixed(0)}/MWh unpriced</text>

        <rect x="950" y="170" width="274" height="210" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
        <text x="974" y="212" font-family="Public Sans, sans-serif" font-size="16" fill="#475569">BAYESIAN TPES</text>
        <text x="974" y="288" font-family="IBM Plex Mono, monospace" font-size="48" font-weight="700" fill="#0f172a">${result.bayesianPosteriorEj.toFixed(1)} EJ</text>
        <text x="974" y="340" font-family="IBM Plex Mono, monospace" font-size="18" fill="#334155">95% CI ±${result.bayesianRelativeUncertaintyPct.toFixed(1)}%</text>
        ${slideFooter}
      </svg>`;

      const slide3 = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
        ${slideHeader(3, 'Six-Pillar Structural Profile')}
        <g transform="translate(80, 165) scale(1.65)">${radar.replace(/<svg[^>]*>|<\/svg>/g, '')}</g>
        <text x="680" y="230" font-family="IBM Plex Mono, monospace" font-size="22" fill="#0f172a">S_fos (Fossil Security):    ${result.sFossil.toFixed(3)}</text>
        <text x="680" y="285" font-family="IBM Plex Mono, monospace" font-size="22" fill="#0f172a">S_min (Mineral Security):   ${result.sMineral.toFixed(3)}</text>
        <text x="680" y="340" font-family="IBM Plex Mono, monospace" font-size="22" fill="#0f172a">S_flex (Grid Flexibility):  ${result.sFlex.toFixed(3)}</text>
        <text x="680" y="395" font-family="IBM Plex Mono, monospace" font-size="22" fill="#0f172a">E_safe (Planetary Safe):    ${result.eSafe.toFixed(3)}</text>
        <text x="680" y="450" font-family="IBM Plex Mono, monospace" font-size="22" fill="#0f172a">J_just (Energy Justice):    ${result.jJust.toFixed(3)}</text>
        <text x="680" y="505" font-family="IBM Plex Mono, monospace" font-size="22" fill="#0f172a">T_tca (True-Cost Eff.):     ${result.tTca.toFixed(3)}</text>
        ${slideFooter}
      </svg>`;

      const mineralLines = country.mineralSupply
        .slice(0, 6)
        .map(
          (m, i) =>
            `<text x="72" y="${220 + i * 64}" font-family="IBM Plex Mono, monospace" font-size="21" fill="#0f172a">${xmlEsc(m.mineral.replace('_', ' ').toUpperCase().padEnd(14))} · IDR ${(m.idr * 100).toFixed(0)}% · Corridor: ${xmlEsc(m.partners[0]?.partnerName ?? 'Global')} (${xmlEsc(m.partners[0]?.chokepointName ?? 'Maritime')})</text>`
        )
        .join('');

      const slide4 = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
        ${slideHeader(4, 'Critical Mineral Chokepoints & Grid Exposure')}
        ${mineralLines}
        ${slideFooter}
      </svg>`;

      const slide5 = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
        ${slideHeader(5, 'Methodology & Formal Citation')}
        <text x="56" y="210" font-family="Public Sans, sans-serif" font-size="20" font-weight="700" fill="#0f172a">Non-Compensatory Geometric Mean Aggregation</text>
        <text x="56" y="252" font-family="Public Sans, sans-serif" font-size="18" fill="#334155">DE-ESI and SJ-ESI combine three structural pillars geometrically so strength in one dimension cannot mask</text>
        <text x="56" y="280" font-family="Public Sans, sans-serif" font-size="18" fill="#334155">acute import concentration, grid outages, or ecological overshoot.</text>
        <text x="56" y="360" font-family="Public Sans, sans-serif" font-size="20" font-weight="700" fill="#0f172a">Recommended APA Citation</text>
        <text x="56" y="400" font-family="IBM Plex Mono, monospace" font-size="15" fill="#1e293b">${xmlEsc(apaCitation.slice(0, 108))}</text>
        <text x="56" y="428" font-family="IBM Plex Mono, monospace" font-size="15" fill="#1e293b">${xmlEsc(apaCitation.slice(108))}</text>
        ${slideFooter}
      </svg>`;

      zip.file('01_title_slide.svg', slide1);
      zip.file('02_kpi_summary_slide.svg', slide2);
      zip.file('03_six_pillar_radar_slide.svg', slide3);
      zip.file('04_mineral_chokepoints_slide.svg', slide4);
      zip.file('05_methodology_citation_slide.svg', slide5);
      zip.file(`policy_brief_${result.iso3}.md`, markdownBrief);
      zip.file('citation.bib', bibtex);
      zip.file(
        'README_POWERPOINT.txt',
        'Import slides 01–05 (*.svg) directly into PowerPoint, Keynote, or Google Slides (16:9 widescreen, lossless vector graphics).'
      );

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exergialab_slide_deck_${result.iso3}_${params.shockScenario}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingSlides(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-brief-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
              One-Click Policy Brief &amp; Slide Deck Generator
            </div>
            <h2 id="policy-brief-title" className="text-base font-bold text-slate-950 mt-0.5">
              {result.name} ({result.iso3}) — Briefing Package
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy brief modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Export Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleDownloadPrintableHtml}
            className="p-3.5 text-left border border-slate-200 hover:border-blue-600 rounded-lg bg-slate-50/70 hover:bg-blue-50/40 transition-colors cursor-pointer space-y-1.5"
          >
            <FileText className="w-5 h-5 text-blue-700" aria-hidden="true" />
            <div className="text-xs font-semibold text-slate-950">2-Page PDF / HTML Brief</div>
            <p className="text-[11px] text-slate-600">
              A4 print-ready HTML with KPI strip, 6-pillar radar, mineral chokepoints &amp; citations.
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerTextDownload(
                `exergialab_policy_brief_${result.iso3}.md`,
                markdownBrief,
                'text/markdown'
              )
            }
            className="p-3.5 text-left border border-slate-200 hover:border-blue-600 rounded-lg bg-slate-50/70 hover:bg-blue-50/40 transition-colors cursor-pointer space-y-1.5"
          >
            <Download className="w-5 h-5 text-emerald-700" aria-hidden="true" />
            <div className="text-xs font-semibold text-slate-950">Markdown Briefing (.md)</div>
            <p className="text-[11px] text-slate-600">
              Clean GFM tables, LaTeX pillar formulas, and BibTeX block for Substack/Quarto/Obsidian.
            </p>
          </button>

          <button
            type="button"
            disabled={downloadingSlides}
            onClick={handleDownloadSlideBundleZip}
            className="p-3.5 text-left border border-slate-200 hover:border-blue-600 rounded-lg bg-slate-50/70 hover:bg-blue-50/40 transition-colors cursor-pointer space-y-1.5 disabled:opacity-60"
          >
            <Presentation className="w-5 h-5 text-amber-700" aria-hidden="true" />
            <div className="text-xs font-semibold text-slate-950">
              {downloadingSlides ? 'Bundling Slides…' : '5-Slide Deck Pack (.zip)'}
            </div>
            <p className="text-[11px] text-slate-600">
              Five 16:9 lossless SVG slides ready to drag into PowerPoint, Keynote, or Google Slides.
            </p>
          </button>
        </div>

        {/* Live Markdown Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Briefing Preview</span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(apaCitation);
                setCopiedApa(true);
                setTimeout(() => setCopiedApa(false), 1800);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              {copiedApa ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedApa ? 'APA Citation Copied' : 'Copy APA Citation'}</span>
            </button>
          </div>
          <pre className="p-3 bg-slate-950 text-slate-200 rounded-md text-[11px] font-mono overflow-x-auto max-h-56 whitespace-pre-wrap">
            {markdownBrief}
          </pre>
        </div>
      </div>
    </div>
  );
}
