# ebi-pride-proteomics-mcp

Zero-key EMBL-EBI PRIDE Archive server over Model Context Protocol (MCP). Proteomics scientists, translational oncology researchers, and mass spectrometry teams can search public PRIDE datasets, inspect project metadata, browse raw and search result files, find similar studies, and explore instrument or software facets without an API key or account. It works over Streamable HTTP right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free Cloudflare Worker endpoint.

```text
https://ebi-pride-proteomics-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `search_pride_projects` | Search EBI PRIDE mass spectrometry proteomics projects by keyword and optional filter |
| `get_pride_project` | Fetch full metadata, organisms, diseases, instruments, PTMs, protocols, and references for a PXD accession |
| `list_pride_project_files` | List raw spectra, peak lists, search results, and metadata files with sizes and download links |
| `get_pride_similar_projects` | Find proteomics datasets in PRIDE that relate to a given project accession |
| `get_pride_facets` | Aggregate PRIDE facet counts for organisms, diseases, instruments, software, and experiment types |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "ebi-pride-proteomics": {
      "url": "https://ebi-pride-proteomics-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `https://www.ebi.ac.uk/pride/ws/archive/v2/` with `Accept: application/json`, a clear `User-Agent` header (`mcpstamp-ebi-pride/1.0`), and automatic retry on transient network or 5xx faults. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream errors don't stay cached. All five tools declare read-only, non-destructive, idempotent, open-world annotations.

## More MCP servers and readiness check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.ebi-pride-proteomics-mcp) with hosted commercial servers and priority endpoints.
