import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getPrideFacets,
  getPrideProject,
  getPrideSimilarProjects,
  InputError,
  listPrideProjectFiles,
  REPO,
  searchPrideProjects,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.1';

export const META = {
  alias: 'ebi-pride-proteomics',
  metaDescription:
    'Zero-key EMBL-EBI PRIDE Archive MCP server for mass spectrometry proteomics datasets, organisms, instruments, diseases, project files, and facets.',
  intro:
    'Live EMBL-EBI PRIDE Archive v2 API queries for mass spectrometry proteomics datasets, organisms, diseases, instruments, PTMs, and project files.',
};

export const TOOL_INFO = [
  {
    name: 'search_pride_projects',
    blurb: 'Search EBI PRIDE mass spectrometry proteomics projects by keyword and optional filter.',
  },
  {
    name: 'get_pride_project',
    blurb: 'Fetch full metadata, protocols, organisms, diseases, instruments, PTMs, and references for a PXD accession.',
  },
  {
    name: 'list_pride_project_files',
    blurb: 'List raw spectra, peak, search result, and metadata files with sizes and download URLs for a PRIDE project.',
  },
  {
    name: 'get_pride_similar_projects',
    blurb: 'Find proteomics projects related to a given PRIDE accession.',
  },
  {
    name: 'get_pride_facets',
    blurb: 'Aggregate PRIDE proteomics facet counts (organisms, instruments, diseases, software, experiment types) for a keyword.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream EBI PRIDE error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'search_pride_projects',
    {
      title: 'Search EBI PRIDE proteomics projects',
      description:
        'Search EMBL-EBI PRIDE Archive mass spectrometry proteomics projects by keyword (e.g. "breast cancer", "phosphorylation", "Orbitrap") and optional filter expression.',
      inputSchema: {
        keyword: z.string().min(2).describe('Search keyword (e.g. "cancer", "Alzheimer", "DIA").'),
        filter: z.string().optional().describe('Optional PRIDE filter expression (e.g. "organisms==Homo sapiens").'),
        page: z.number().int().min(0).optional().describe('Zero-based page index (default 0).'),
        limit: z.number().int().min(1).max(30).optional().describe('Maximum projects to return (default 10, max 30).'),
      },
      annotations: { title: 'Search EBI PRIDE proteomics projects', ...RO },
    },
    wrap((a: any) => searchPrideProjects(fetchText, a))
  );

  server.registerTool(
    'get_pride_project',
    {
      title: 'Get EBI PRIDE project details',
      description:
        'Fetch full metadata for a PRIDE Archive accession (e.g. PXD000001), including organisms, diseases, mass spectrometers, PTMs, protocols, DOI, and PubMed references.',
      inputSchema: {
        accession: z.string().min(9).describe('PRIDE project accession (e.g. "PXD000001").'),
      },
      annotations: { title: 'Get EBI PRIDE project details', ...RO },
    },
    wrap((a: any) => getPrideProject(fetchText, a))
  );

  server.registerTool(
    'list_pride_project_files',
    {
      title: 'List files in a PRIDE project',
      description:
        'List downloadable mass spectrometry raw files, search results, peak lists, and metadata files for a PRIDE project accession.',
      inputSchema: {
        accession: z.string().min(9).describe('PRIDE project accession (e.g. "PXD000001").'),
        page: z.number().int().min(0).optional().describe('Zero-based page index (default 0).'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum files to return (default 15, max 50).'),
      },
      annotations: { title: 'List files in a PRIDE project', ...RO },
    },
    wrap((a: any) => listPrideProjectFiles(fetchText, a))
  );

  server.registerTool(
    'get_pride_similar_projects',
    {
      title: 'Find similar PRIDE proteomics projects',
      description:
        'Retrieve proteomics datasets in EBI PRIDE that are similar to a given PRIDE project accession.',
      inputSchema: {
        accession: z.string().min(9).describe('PRIDE project accession (e.g. "PXD000001").'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum similar projects to return (default 10, max 25).'),
      },
      annotations: { title: 'Find similar PRIDE proteomics projects', ...RO },
    },
    wrap((a: any) => getPrideSimilarProjects(fetchText, a))
  );

  server.registerTool(
    'get_pride_facets',
    {
      title: 'Get PRIDE proteomics facet counts',
      description:
        'Retrieve aggregated PRIDE Archive facet counts for organisms, diseases, mass spectrometry instruments, search software, and experiment types matching a keyword.',
      inputSchema: {
        keyword: z.string().min(2).describe('Search keyword (e.g. "cancer", "SARS-CoV-2", "phosphoproteomics").'),
        facet_limit: z.number().int().min(1).max(25).optional().describe('Top values per facet category (default 10, max 25).'),
      },
      annotations: { title: 'Get PRIDE proteomics facet counts', ...RO },
    },
    wrap((a: any) => getPrideFacets(fetchText, a))
  );

  return server;
}
