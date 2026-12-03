# LocalSig over stdio (bin/localsig-stdio.mjs): the same MCP tools as the live service, run in this process. get_advice and
# tools/list work offline; the other tools read Maryland's public sources directly. No keys, nothing logged.
# The live service is Streamable HTTP at https://localsig.adamson-cf.workers.dev/mcp ; this image is for local clients and checks.
FROM node:22-slim
WORKDIR /app
COPY . .
CMD ["node", "bin/localsig-stdio.mjs"]
