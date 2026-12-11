GGXX AC+R web build - static copy

Serve this folder as plain static files. The server must:
- answer Range requests (bytes=N-M) with 206 (Caddy file_server and @fastify/static do)
- serve .wasm as application/wasm
- send on every file in this folder (needed by the multi-threaded versions: /, mt/, lowmem/mt/, stream/mt/ Play button):
    Cross-Origin-Opener-Policy: same-origin
    Cross-Origin-Embedder-Policy: require-corp
- recommended: Cache-Control: no-cache
- do NOT compress the .zip files (no Caddy "encode" / @fastify/compress on them)

versions.json files are static. Their values are tied to the zips and to ggxx.zip.head,
so keep them as they are. If you ever replace a zip, versions.json and ggxx.zip.head
must be regenerated together (ask for it).

This tar uses hardlinks: the three big zips exist once on disk even though every
version folder lists them. Extract with:  tar -xf ggxx-site.tar
