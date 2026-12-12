#!/usr/bin/env python3
"""Builds mods/<id>/manifest.json: a list of every file in the mod folder.
The web engine uses it to resolve paths case-insensitively (the mods were made on Windows)."""
import json, os, sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'mods')
for mod in sorted(os.listdir(root)):
    base = os.path.join(root, mod)
    if not os.path.isdir(base):
        continue
    files = []
    for dirpath, _, names in os.walk(base):
        for n in names:
            rel = os.path.relpath(os.path.join(dirpath, n), base).replace(os.sep, '/')
            if rel != 'manifest.json':
                files.append(rel)
    files.sort()
    with open(os.path.join(base, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(files, f, ensure_ascii=False)
    print(mod, len(files), 'files')
