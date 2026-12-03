import { useEffect } from 'react';
import { SHOCK_SCENARIOS } from '../data/globalEnergyDataset';
import type { ComputedCountryResult, ModelParameters, WorkspaceTab } from '../types/energy';

interface UseCountrySeoOptions {
  selectedResult?: ComputedCountryResult;
  allResults: ComputedCountryResult[];
  activeTab: WorkspaceTab;
  params: ModelParameters;
  compareResult?: ComputedCountryResult | null;
}

const MODULE_LABELS: Record<WorkspaceTab, string> = {
  indices: 'Global Energy Indices',
  mrio: 'Exergy MRIO & Dynamic EROI',
  hourly: 'Hourly Grid (ERA5)',
  harmonizer: 'Bayesian Harmonizer',
  wargame: 'Geopolitical War-Game',
  databank: 'Polyglot Code & Databank',
};

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(id: string, payload: unknown) {
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.id = id;
    el.type = 'application/ld+json';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(payload);
}

/**
 * Dynamically synchronizes country-specific HTML meta tags, canonical links,
 * and Schema.org JSON-LD (BreadcrumbList + Dataset + WebPage) for search engines
 * and social crawlers across SPA navigation and /country/:iso routes.
 */
export function useCountrySeo({
  selectedResult,
  allResults,
  activeTab,
  params,
  compareResult,
}: UseCountrySeoOptions) {
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined' || !selectedResult) {
      return;
    }

    const sortedDe = [...allResults].sort((a, b) => b.deEsi - a.deEsi);
    const sortedSj = [...allResults].sort((a, b) => b.sjEsi - a.sjEsi);
    const deRank = Math.max(1, sortedDe.findIndex((r) => r.iso3 === selectedResult.iso3) + 1);
    const sjRank = Math.max(1, sortedSj.findIndex((r) => r.iso3 === selectedResult.iso3) + 1);
    const total = allResults.length;

    const origin = window.location.origin;
    const isCountryPath = /^\/country\/[A-Za-z0-9_-]{2,8}\/?$/i.test(window.location.pathname);

    // Keep /country/:iso path synced when user switches country on a country route
    if (isCountryPath) {
      const targetPath = `/country/${encodeURIComponent(selectedResult.iso3)}`;
      if (window.location.pathname.toUpperCase() !== targetPath.toUpperCase()) {
        window.history.replaceState(null, '', `${targetPath}${window.location.search}`);
      }
    }

    const scenarioMeta = SHOCK_SCENARIOS[params.shockScenario];
    const moduleLabel = MODULE_LABELS[activeTab];
    const canonicalQuery =
      params.shockScenario !== 'baseline'
        ? `?scenario=${encodeURIComponent(params.shockScenario)}`
        : '';
    const countryCanonical = `${origin}/country/${encodeURIComponent(selectedResult.iso3)}${canonicalQuery}`;
    const currentUrl =
      activeTab === 'indices'
        ? countryCanonical
        : `${origin}/?tab=${encodeURIComponent(activeTab)}&iso=${encodeURIComponent(selectedResult.iso3)}`;

    const title = compareResult
      ? `${selectedResult.name} vs ${compareResult.name} Energy Security (DE-ESI & SJ-ESI) — ExergiaLab`
      : activeTab === 'indices'
        ? `${selectedResult.name} (${selectedResult.iso3}) Energy Security & Sustainability — ExergiaLab`
        : `${selectedResult.name} (${selectedResult.iso3}) · ${moduleLabel} — ExergiaLab`;

    const description = compareResult
      ? `Compare ${selectedResult.name} (DE-ESI ${selectedResult.deEsi.toFixed(3)}, SJ-ESI ${selectedResult.sjEsi.toFixed(3)}) against ${compareResult.name} (DE-ESI ${compareResult.deEsi.toFixed(3)}, SJ-ESI ${compareResult.sjEsi.toFixed(3)}) under ${scenarioMeta.label}.`
      : `${selectedResult.name} (${selectedResult.iso3}): DE-ESI ${selectedResult.deEsi.toFixed(3)} (Rank #${deRank}/${total}), SJ-ESI ${selectedResult.sjEsi.toFixed(3)} (Rank #${sjRank}/${total}), Bayesian TPES ${selectedResult.bayesianPosteriorEj.toFixed(2)} EJ (±${selectedResult.bayesianRelativeUncertaintyPct.toFixed(1)}%).`;

    const keywords = [
      selectedResult.name,
      selectedResult.iso3,
      selectedResult.regionGroup,
      'DE-ESI',
      'SJ-ESI',
      'Dual-Era Energy Security Index',
      'Safe and Just Energy Sustainability Index',
      'Exergy MRIO',
      'Bayesian TPES',
      moduleLabel,
      'ExergiaLab',
    ].join(', ');

    const ogImage = `${origin}/og/${encodeURIComponent(selectedResult.iso3)}.svg?scenario=${encodeURIComponent(params.shockScenario)}${compareResult ? `&vs=${encodeURIComponent(compareResult.iso3)}` : ''}`;

    document.title = title;
    upsertMetaTag('name', 'description', description);
    upsertMetaTag('name', 'keywords', keywords);
    upsertMetaTag('name', 'robots', 'index, follow, max-image-preview:large');
    upsertCanonicalLink(currentUrl);

    upsertMetaTag('property', 'og:type', 'article');
    upsertMetaTag('property', 'og:site_name', 'ExergiaLab');
    upsertMetaTag('property', 'og:title', title);
    upsertMetaTag('property', 'og:description', description);
    upsertMetaTag('property', 'og:url', currentUrl);
    upsertMetaTag('property', 'og:image', ogImage);

    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', title);
    upsertMetaTag('name', 'twitter:description', description);
    upsertMetaTag('name', 'twitter:image', ogImage);

    const breadcrumbItems = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'ExergiaLab',
        item: `${origin}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: moduleLabel,
        item: `${origin}/?tab=${encodeURIComponent(activeTab)}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: selectedResult.regionGroup,
        item: `${origin}/?tab=indices&region=${encodeURIComponent(selectedResult.regionGroup)}`,
      },
      {
        '@type': 'ListItem',
        position: 4,
        name: `${selectedResult.name} (${selectedResult.iso3})`,
        item: countryCanonical,
      },
    ];

    upsertJsonLd('exergialab-country-jsonld', {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          '@id': `${countryCanonical}#breadcrumb`,
          itemListElement: breadcrumbItems,
        },
        {
          '@type': 'Dataset',
          '@id': `${countryCanonical}#dataset`,
          name: `${selectedResult.name} (${selectedResult.iso3}) Energy Security (DE-ESI) & Sustainability (SJ-ESI) Profile`,
          description,
          url: countryCanonical,
          identifier: 'https://doi.org/10.5281/zenodo.24768655',
          version: 'v1.1.2',
          license: 'https://creativecommons.org/licenses/by/4.0/',
          isAccessibleForFree: true,
          spatialCoverage: {
            '@type': 'Place',
            name: selectedResult.name,
            identifier: selectedResult.iso3,
          },
          temporalCoverage: '2000/2025',
          variableMeasured: [
            {
              '@type': 'PropertyValue',
              name: 'Dual-Era Energy Security Index (DE-ESI)',
              value: Number(selectedResult.deEsi.toFixed(4)),
              minValue: 0,
              maxValue: 1,
              description: `Rank #${deRank} of ${total}`,
            },
            {
              '@type': 'PropertyValue',
              name: 'Safe & Just Energy Sustainability Index (SJ-ESI)',
              value: Number(selectedResult.sjEsi.toFixed(4)),
              minValue: 0,
              maxValue: 1,
              description: `Rank #${sjRank} of ${total}`,
            },
            {
              '@type': 'PropertyValue',
              name: 'Fossil Supply Security (S_fossil)',
              value: Number(selectedResult.sFossil.toFixed(4)),
            },
            {
              '@type': 'PropertyValue',
              name: 'Critical Mineral Security (S_mineral)',
              value: Number(selectedResult.sMineral.toFixed(4)),
            },
            {
              '@type': 'PropertyValue',
              name: 'Grid Flexibility & SAIDI (S_flex)',
              value: Number(selectedResult.sFlex.toFixed(4)),
            },
            {
              '@type': 'PropertyValue',
              name: 'Bayesian Harmonized TPES',
              value: Number(selectedResult.bayesianPosteriorEj.toFixed(3)),
              unitText: 'EJ',
            },
          ],
        },
        {
          '@type': 'WebPage',
          '@id': `${currentUrl}#webpage`,
          url: currentUrl,
          name: title,
          description,
          breadcrumb: { '@id': `${countryCanonical}#breadcrumb` },
          mainEntity: { '@id': `${countryCanonical}#dataset` },
        },
      ],
    });
  }, [selectedResult, allResults, activeTab, params.shockScenario, compareResult]);
}
