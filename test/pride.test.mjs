import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPrideFacets,
  getPrideProject,
  getPrideSimilarProjects,
  InputError,
  listPrideProjectFiles,
  normalizePrideAccession,
  searchPrideProjects,
} from '../dist/core.js';
import { createServer, TOOL_INFO } from '../dist/tools.js';

const mockFetch = async (url) => {
  if (url.includes('/search/projects')) {
    return JSON.stringify([
      {
        accession: 'PXD000001',
        title: 'TMT spikes proteomics dataset',
        publicationDate: '2012-03-14',
        organisms: [{ name: 'Homo sapiens' }],
        diseases: [],
        instruments: [{ name: 'LTQ Orbitrap Velos' }],
        experimentTypes: [{ name: 'Shotgun proteomics' }],
        keywords: ['TMT', 'proteomics'],
      },
    ]);
  }
  if (url.includes('/projects/PXD000001/files')) {
    return JSON.stringify([
      {
        fileName: 'F063721.dat-mztab.txt',
        fileCategory: { name: 'RESULT' },
        fileSizeBytes: 123456,
        compress: false,
        checksum: 'abc123',
        publicFileLocations: [{ name: 'FTP Protocol', value: 'ftp://ftp.pride.ebi.ac.uk/PXD000001/F063721.dat-mztab.txt' }],
      },
    ]);
  }
  if (url.includes('/projects/PXD000001/similarProjects')) {
    return JSON.stringify([
      {
        accession: 'PXD000002',
        title: 'Related TMT study',
        organisms: [{ name: 'Homo sapiens' }],
      },
    ]);
  }
  if (url.includes('/projects/PXD000001')) {
    return JSON.stringify({
      accession: 'PXD000001',
      title: 'TMT spikes proteomics dataset',
      projectDescription: 'Spike-in benchmark study.',
      organisms: [{ name: 'Homo sapiens' }],
      instruments: [{ name: 'LTQ Orbitrap Velos' }],
      softwares: [{ name: 'MaxQuant' }],
      references: [{ pubmedId: 23692960, doi: '10.1002/pmic.201200555' }],
    });
  }
  if (url.includes('/facet/projects')) {
    return JSON.stringify({
      organisms: { 'Homo sapiens': 5000 },
      instruments: { 'Q Exactive': 1200 },
      softwares: { MaxQuant: 3100 },
      diseases: { 'Breast cancer': 450 },
      experimentTypes: { 'Shotgun proteomics': 4200 },
      keywords: { Human: 996 },
    });
  }
  throw new Error(`Unexpected mock URL: ${url}`);
};

test('normalizePrideAccession validates accessions', () => {
  assert.equal(normalizePrideAccession('pxd000001'), 'PXD000001');
  assert.throws(() => normalizePrideAccession('BAD123'), InputError);
});

test('searchPrideProjects returns parsed projects', async () => {
  const res = await searchPrideProjects(mockFetch, { keyword: 'cancer', limit: 2 });
  assert.equal(res.returned, 1);
  assert.equal(res.projects[0].accession, 'PXD000001');
});

test('getPrideProject returns full metadata', async () => {
  const res = await getPrideProject(mockFetch, { accession: 'PXD000001' });
  assert.equal(res.project.accession, 'PXD000001');
  assert.equal(res.project.softwares[0], 'MaxQuant');
});

test('listPrideProjectFiles parses file list', async () => {
  const res = await listPrideProjectFiles(mockFetch, { accession: 'PXD000001', limit: 2 });
  assert.equal(res.files[0].file_name, 'F063721.dat-mztab.txt');
  assert.equal(res.files[0].size_bytes, 123456);
});

test('getPrideSimilarProjects returns related accessions', async () => {
  const res = await getPrideSimilarProjects(mockFetch, { accession: 'PXD000001' });
  assert.equal(res.similar_projects[0].accession, 'PXD000002');
});

test('getPrideFacets returns sorted facet counts', async () => {
  const res = await getPrideFacets(mockFetch, { keyword: 'cancer', facet_limit: 5 });
  assert.equal(res.facets.softwares[0].name, 'MaxQuant');
  assert.equal(res.facets.softwares[0].count, 3100);
});

test('createServer exposes all 5 tools', () => {
  const server = createServer(mockFetch);
  assert.ok(server);
  assert.equal(TOOL_INFO.length, 5);
});
