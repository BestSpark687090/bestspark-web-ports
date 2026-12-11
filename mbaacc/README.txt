MBAA Current Code web build (Boxedwine). Same server requirements as the GGXX folder:
Range requests -> 206, .wasm as application/wasm, COOP same-origin + COEP require-corp,
and no compression on .zip / .p files.

index.html has <base href=/games/ports/mbaacc/>: change it if you serve the folder elsewhere.

Layout:
- mbaacc.zip      small game files (exe, dlls, ini, movie), plus "<name>.link" symlinks
- mbaap/*.p       the 6 big archives (60-940 MB), served as plain files and streamed on demand
                  into /mbaap, which Boxedwine mounts at /mnt/mbaap (where the .link files point)
- mbaap/*.p.head  stream index for each archive (no zip regions, prefetches the first 2 MB)
- versions.json   "<bytes>-<mtime>" for each file. Rebuild it and the .head files if a file changes.

Files under mbaap/ and the boxedwine runtime are hardlinks, so they take no extra disk space.
