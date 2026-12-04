import type { FetchText } from './types.js';

export const REPO = 'ebi-pride-proteomics-mcp';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

const API_BASE = 'https://www.ebi.ac.uk/pride/ws/archive/v2';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

function clampLimit(n: number | undefined, def = 10, max = 30): number {
  if (n === undefined || Number.isNaN(n)) return def;
  return Math.max(1, Math.min(max, Math.floor(n)));
}

export function normalizePrideAccession(raw: string): string {
  const acc = String(raw ?? '').trim().toUpperCase();
  if (!/^(PXD|PRD|PAD)\d{6}$/.test(acc)) {
    throw new InputError(`Invalid PRIDE accession "${raw}". Expected format like "PXD000001".`);
  }
  return acc;
}

function extractNames(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && 'name' in item) return String((item as any).name ?? '');
      return '';
    })
    .filter(Boolean);
}

export async function searchPrideProjects(
  fetchText: FetchText,
  args: { keyword: string; filter?: string; page?: number; limit?: number }
) {
  const kw = String(args.keyword ?? '').trim();
  if (kw.length < 2) throw new InputError('Keyword must be at least 2 characters.');
  const limit = clampLimit(args.limit, 10, 30);
  const page = Math.max(0, Math.floor(args.page ?? 0));
  const params = new URLSearchParams({
    keyword: kw,
    pageSize: String(limit),
    page: String(page),
  });
  if (args.filter && args.filter.trim()) {
    params.set('filter', args.filter.trim());
  }
  const text = await fetchText(`${API_BASE}/search/projects?${params.toString()}`, { cacheTtl: 600 });
  const raw = JSON.parse(text);
  const list = Array.isArray(raw) ? raw : [];
  const projects = list.map((p: any) => ({
    accession: p.accession ?? '',
    title: p.title ?? '',
    publication_date: p.publicationDate ?? null,
    submission_date: p.submissionDate ?? null,
    organisms: extractNames(p.organisms),
    diseases: extractNames(p.diseases),
    instruments: extractNames(p.instruments),
    experiment_types: extractNames(p.experimentTypes),
    keywords: Array.isArray(p.keywords) ? p.keywords : [],
    pride_url: p.accession ? `https://www.ebi.ac.uk/pride/archive/projects/${p.accession}` : null,
  }));
  return {
    summary: `Found ${projects.length} PRIDE proteomics projects for "${kw}" (page ${page}).`,
    keyword: kw,
    page,
    returned: projects.length,
    projects,
  };
}

export async function getPrideProject(fetchText: FetchText, args: { accession: string }) {
  const acc = normalizePrideAccession(args.accession);
  const text = await fetchText(`${API_BASE}/projects/${acc}`, { cacheTtl: 1800 });
  const p = JSON.parse(text);
  const project = {
    accession: p.accession ?? acc,
    title: p.title ?? '',
    description: p.projectDescription ?? null,
    sample_processing_protocol: p.sampleProcessingProtocol ?? null,
    data_processing_protocol: p.dataProcessingProtocol ?? null,
    submission_type: p.submissionType ?? null,
    submission_date: p.submissionDate ?? null,
    publication_date: p.publicationDate ?? null,
    doi: p.doi ?? null,
    license: p.license ?? null,
    organisms: extractNames(p.organisms),
    organism_parts: extractNames(p.organismParts),
    diseases: extractNames(p.diseases),
    instruments: extractNames(p.instruments),
    softwares: extractNames(p.softwares),
    experiment_types: extractNames(p.experimentTypes),
    quantification_methods: extractNames(p.quantificationMethods),
    identified_ptms: extractNames(p.identifiedPTMStrings),
    keywords: Array.isArray(p.keywords) ? p.keywords : [],
    countries: Array.isArray(p.countries) ? p.countries : [],
    references: Array.isArray(p.references)
      ? p.references.map((r: any) => ({
          pubmed_id: r.pubmedId ?? null,
          doi: r.doi ?? null,
          reference_line: r.referenceLine ?? null,
        }))
      : [],
    pride_url: `https://www.ebi.ac.uk/pride/archive/projects/${acc}`,
  };
  return {
    summary: `PRIDE project ${project.accession}: "${project.title}" (${project.organisms.join(', ') || 'organism unspecified'}).`,
    project,
  };
}

export async function listPrideProjectFiles(
  fetchText: FetchText,
  args: { accession: string; page?: number; limit?: number }
) {
  const acc = normalizePrideAccession(args.accession);
  const limit = clampLimit(args.limit, 15, 50);
  const page = Math.max(0, Math.floor(args.page ?? 0));
  const params = new URLSearchParams({
    pageSize: String(limit),
    page: String(page),
  });
  const text = await fetchText(`${API_BASE}/projects/${acc}/files?${params.toString()}`, { cacheTtl: 1800 });
  const raw = JSON.parse(text);
  const list = Array.isArray(raw) ? raw : [];
  const files = list.map((f: any) => ({
    file_name: f.fileName ?? '',
    category: f.fileCategory?.name ?? null,
    size_bytes: typeof f.fileSizeBytes === 'number' ? f.fileSizeBytes : null,
    compressed: Boolean(f.compress),
    checksum: f.checksum ?? null,
    download_urls: Array.isArray(f.publicFileLocations)
      ? f.publicFileLocations.map((loc: any) => ({ protocol: loc.name ?? null, url: loc.value ?? null }))
      : [],
  }));
  return {
    summary: `Retrieved ${files.length} files for PRIDE project ${acc} (page ${page}).`,
    accession: acc,
    page,
    returned: files.length,
    files,
  };
}

export async function getPrideSimilarProjects(
  fetchText: FetchText,
  args: { accession: string; limit?: number }
) {
  const acc = normalizePrideAccession(args.accession);
  const limit = clampLimit(args.limit, 10, 25);
  const params = new URLSearchParams({ pageSize: String(limit), page: '0' });
  const text = await fetchText(`${API_BASE}/projects/${acc}/similarProjects?${params.toString()}`, { cacheTtl: 1800 });
  const raw = JSON.parse(text);
  const list = Array.isArray(raw) ? raw : [];
  const similar_projects = list.map((p: any) => ({
    accession: p.accession ?? '',
    title: p.title ?? '',
    publication_date: p.publicationDate ?? null,
    organisms: extractNames(p.organisms),
    diseases: extractNames(p.diseases),
    instruments: extractNames(p.instruments),
    pride_url: p.accession ? `https://www.ebi.ac.uk/pride/archive/projects/${p.accession}` : null,
  }));
  return {
    summary: `Found ${similar_projects.length} proteomics projects similar to ${acc}.`,
    accession: acc,
    returned: similar_projects.length,
    similar_projects,
  };
}

export async function getPrideFacets(
  fetchText: FetchText,
  args: { keyword: string; facet_limit?: number }
) {
  const kw = String(args.keyword ?? '').trim();
  if (kw.length < 2) throw new InputError('Keyword must be at least 2 characters.');
  const facetLimit = clampLimit(args.facet_limit, 10, 25);
  const params = new URLSearchParams({
    keyword: kw,
    facetPageSize: String(facetLimit),
  });
  const text = await fetchText(`${API_BASE}/facet/projects?${params.toString()}`, { cacheTtl: 900 });
  const raw = JSON.parse(text);
  const pickFacet = (obj: unknown) => {
    if (!obj || typeof obj !== 'object') return [];
    return Object.entries(obj as Record<string, unknown>)
      .map(([name, count]) => ({ name, count: Number(count) }))
      .filter((x) => !Number.isNaN(x.count))
      .sort((a, b) => b.count - a.count)
      .slice(0, facetLimit);
  };
  const facets = {
    organisms: pickFacet(raw.organisms),
    diseases: pickFacet(raw.diseases),
    instruments: pickFacet(raw.instruments),
    softwares: pickFacet(raw.softwares),
    experiment_types: pickFacet(raw.experimentTypes),
    keywords: pickFacet(raw.keywords),
  };
  return {
    summary: `Retrieved PRIDE facet distributions for "${kw}" (${facets.organisms.length} organisms, ${facets.instruments.length} instruments, ${facets.softwares.length} softwares).`,
    keyword: kw,
    facets,
  };
}
