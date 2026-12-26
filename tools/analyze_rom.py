#!/usr/bin/env python3
"""Analyse a Nintendo DS ROM against the upstream USA (ANDE) Brain Age reference.

Reads an .nds file supplied by the user (no ROM is shipped in this repo), prints
header facts, ARM9/ARM7 sizes and hashes, the NitroFS inventory, a path-by-path
comparison with the upstream ANDE NitroFS manifest, and a per-function byte
identity check against the upstream ANDE function hashes.

The upstream reference files are pinned to the commits this repository was
written against and are downloaded into local/upstream/ on first use.

Usage:
    python3 tools/analyze_rom.py --rom path/to/game.nds [--json out.json]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import struct
import sys
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / "local" / "upstream"

UPSTREAM_SOURCES_URL = (
    "https://raw.githubusercontent.com/rustygraham/brainage-decomp/"
    "3d0ad1a40f97678bad67a9ee82639775d5b2bf46/tools/matching/sources.json"
)
UPSTREAM_MANIFEST_URL = (
    "https://raw.githubusercontent.com/rustygraham/brainage-decomp-web/"
    "297fe8d7dfb682a48c3db1c1c1e8495afe924fbb/assets/nitrofs_manifest.json"
)

# Reference values from the upstream brainage-decomp docs (USA Rev 1, ANDE).
ANDE_ROM_SHA256 = "ac83193346fdca6ea449a6cb60bbe44d327eeb66f2d619d9b1bf8f73600faf5e"
ANDE_ARM7_SHA256 = "abef0964e4dde0ad115b814ff5b31a3e748c48691bed8cd4e910bb709069b931"
ANDE_ARM9_SIZE = 864792
ANDE_ARM9_FUNCTIONS = 2988
ANDE_ARM7_FUNCTIONS = 846
ANDE_ROM_SIZE = 16777216
ANDP_ROM_SHA1 = "a4c8b20886cbfc44311658b97aeb23b407f7aba2"

ARM9_RAM_BASE = 0x02000000


def fetch(url: str, dest: Path) -> Path:
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        print(f"downloading {url}", file=sys.stderr)
        req = urllib.request.Request(url, headers={"User-Agent": "brainage-eu-web/analyze"})
        with urllib.request.urlopen(req, timeout=120) as r:
            dest.write_bytes(r.read())
    return dest


def parse_header(d: bytes) -> dict:
    (a9_off, a9_entry, a9_ram, a9_size) = struct.unpack_from("<IIII", d, 0x20)
    (a7_off, a7_entry, a7_ram, a7_size) = struct.unpack_from("<IIII", d, 0x30)
    (fnt_off, fnt_size, fat_off, fat_size) = struct.unpack_from("<IIII", d, 0x40)
    return {
        "title": d[0x00:0x0C].decode("ascii", "replace").rstrip("\0"),
        "game_code": d[0x0C:0x10].decode("ascii", "replace"),
        "maker_code": d[0x10:0x12].decode("ascii", "replace"),
        "unit_code": d[0x12],
        "version": d[0x1E],
        "size": len(d),
        "sha256": hashlib.sha256(d).hexdigest(),
        "sha1": hashlib.sha1(d).hexdigest(),
        "md5": hashlib.md5(d).hexdigest(),
        "arm9": {
            "offset": a9_off, "entry": a9_entry, "ram": a9_ram, "size": a9_size,
            "sha256": hashlib.sha256(d[a9_off:a9_off + a9_size]).hexdigest(),
        },
        "arm7": {
            "offset": a7_off, "entry": a7_entry, "ram": a7_ram, "size": a7_size,
            "sha256": hashlib.sha256(d[a7_off:a7_off + a7_size]).hexdigest(),
        },
        "fnt": {"offset": fnt_off, "size": fnt_size},
        "fat": {"offset": fat_off, "size": fat_size},
    }


def parse_nitrofs(d: bytes) -> dict[str, tuple[int, int, int]]:
    """Return {path: (file_id, start, end)} for every file in the ROM's NitroFS."""
    fnt_off, fnt_size, fat_off, fat_size = struct.unpack_from("<IIII", d, 0x40)
    files: dict[str, tuple[int, int, int]] = {}

    def walk(entry_off: int, prefix: str) -> None:
        sub_rel, first_fid = struct.unpack_from("<IH", d, fnt_off + entry_off)
        pos = fnt_off + sub_rel
        fid = first_fid
        while True:
            b = d[pos]
            pos += 1
            if b == 0:
                break
            is_dir = (b & 0x80) != 0
            name_len = b & 0x7F
            name = d[pos:pos + name_len].decode("ascii", "replace")
            pos += name_len
            if is_dir:
                dir_id = struct.unpack_from("<H", d, pos)[0]
                pos += 2
                walk((dir_id & 0xFFF) * 8, prefix + name + "/")
            else:
                start, end = struct.unpack_from("<II", d, fat_off + fid * 8)
                files[prefix + name] = (fid, start, end)
                fid += 1

    walk(0, "")
    return files


def source_class(src: str) -> str:
    if "/game/" in src:
        return "game"
    if "/middleware/" in src:
        return "middleware"
    if "/libs/" in src:
        return "libs"
    return "other"


def analyze(rom_path: Path, manifest_path: Path, sources_path: Path) -> dict:
    d = rom_path.read_bytes()
    header = parse_header(d)

    # ---- NitroFS vs the upstream ANDE manifest --------------------------------
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    ande_by_path = {f["path"]: f for f in manifest["files"]}
    files = parse_nitrofs(d)

    common = sorted(set(files) & set(ande_by_path))
    only_rom = sorted(set(files) - set(ande_by_path))
    only_ande = sorted(set(ande_by_path) - set(files))
    changed, identical = [], []
    for path in common:
        _, start, end = files[path]
        entry = ande_by_path[path]
        if end - start == entry["size"] and hashlib.sha256(d[start:end]).hexdigest() == entry["sha256"]:
            identical.append(path)
        else:
            changed.append({"path": path, "rom_size": end - start, "ande_size": entry["size"]})

    nitrofs = {
        "file_count": len(files),
        "dirs_with_files": len({p.rsplit("/", 1)[0] for p in files if "/" in p}),
        "payload_bytes": sum(end - start for _, start, end in files.values()),
        "max_file_end": hex(max(end for _, _, end in files.values())),
    }
    vs_ande = {
        "ande_file_count": len(ande_by_path),
        "ande_payload_bytes": manifest["nitrofs"]["total_payload_bytes"],
        "common_paths": len(common),
        "identical": len(identical),
        "changed": len(changed),
        "only_in_this_rom": len(only_rom),
        "only_in_ande": len(only_ande),
        "changed_files": changed,
        "only_in_this_rom_files": only_rom,
        "only_in_ande_files": only_ande,
    }

    # ---- ARM9 per-function byte identity at the same address ------------------
    sources = json.loads(sources_path.read_text(encoding="utf-8"))
    arm9_off, arm9_size = header["arm9"]["offset"], header["arm9"]["size"]
    a9 = d[arm9_off:arm9_off + arm9_size]
    funcs = [(g["source"], f) for g in sources["groups"] for f in g.get("functions", [])]
    comparable = matched = matched_bytes = 0
    skipped = 0
    matched_by_class: Counter = Counter()
    matched_ranges: dict[str, list[int]] = defaultdict(lambda: [1 << 62, -1])
    last_match_end = 0
    matched_functions = []
    for src, f in funcs:
        addr = int(f["address"], 16)
        n = f["reference_bytes"]
        off = addr - ARM9_RAM_BASE
        if off < 0 or off + n > len(a9):
            skipped += 1
            continue
        comparable += 1
        if hashlib.sha256(a9[off:off + n]).hexdigest() == f["reference_sha256"]:
            matched += 1
            matched_bytes += n
            matched_by_class[source_class(src)] += 1
            last_match_end = max(last_match_end, addr + n)
            matched_functions.append({"symbol": f["symbol"], "address": hex(addr), "bytes": n, "source": src})
            r = matched_ranges[source_class(src)]
            r[0] = min(r[0], addr)
            r[1] = max(r[1], addr + n)

    function_check = {
        "method": (
            "sha256 of the ANDP ARM9 bytes at each ANDE function's address is compared with the "
            "reference_sha256 in upstream sources.json (byte-identical whole function at the same address)."
        ),
        "ande_functions_total": len(funcs),
        "comparable_in_main_ram": comparable,
        "skipped_outside_main_ram": skipped,
        "byte_identical_at_same_address": matched,
        "matched_bytes": matched_bytes,
        "matched_by_class": dict(matched_by_class),
        "last_matched_end": hex(last_match_end),
        "matched_functions": matched_functions,
    }

    return {
        "schema": "brainage-eu-analysis/1",
        "rom": header,
        "reference_ande": {
            "rom_sha256": ANDE_ROM_SHA256,
            "rom_size": ANDE_ROM_SIZE,
            "arm9_size": ANDE_ARM9_SIZE,
            "arm9_size_delta": header["arm9"]["size"] - ANDE_ARM9_SIZE,
            "arm9_functions": ANDE_ARM9_FUNCTIONS,
            "arm7_sha256": ANDE_ARM7_SHA256,
            "arm7_identical": header["arm7"]["sha256"] == ANDE_ARM7_SHA256,
            "arm7_functions": ANDE_ARM7_FUNCTIONS,
        },
        "nitrofs": nitrofs,
        "nitrofs_vs_ande": vs_ande,
        "arm9_function_check": function_check,
        "identity": {
            "expected_no_intro_sha1": ANDP_ROM_SHA1,
            "sha1_matches_expected": header["sha1"] == ANDP_ROM_SHA1,
        },
    }


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--rom", required=True, type=Path, help="path to your own European ANDP .nds dump")
    ap.add_argument("--manifest", type=Path, help="upstream ANDE NitroFS manifest (default: download pinned copy)")
    ap.add_argument("--sources", type=Path, help="upstream ANDE sources.json (default: download pinned copy)")
    ap.add_argument("--json", type=Path, help="write the full report as JSON")
    args = ap.parse_args()

    manifest = args.manifest or fetch(UPSTREAM_MANIFEST_URL, CACHE_DIR / "nitrofs_manifest.json")
    sources = args.sources or fetch(UPSTREAM_SOURCES_URL, CACHE_DIR / "sources.json")

    rep = analyze(args.rom, manifest, sources)

    h = rep["rom"]
    r = rep["reference_ande"]
    n = rep["nitrofs"]
    v = rep["nitrofs_vs_ande"]
    f = rep["arm9_function_check"]

    print(f"ROM      {args.rom.name}")
    print(f"  size      {h['size']:,} B   title {h['title']!r}   code {h['game_code']}   version {h['version']}")
    print(f"  sha256    {h['sha256']}")
    print(f"  sha1      {h['sha1']}   expected {rep['identity']['expected_no_intro_sha1']} -> {rep['identity']['sha1_matches_expected']}")
    print()
    print("ARM9")
    print(f"  offset {h['arm9']['offset']:#x}  entry {h['arm9']['entry']:#x}  size {h['arm9']['size']:,} B  (ANDE {r['arm9_size']:,} B, delta {r['arm9_size_delta']:+,} B)")
    print(f"  sha256 {h['arm9']['sha256']}")
    print("ARM7")
    print(f"  offset {h['arm7']['offset']:#x}  entry {h['arm7']['entry']:#x}  size {h['arm7']['size']:,} B")
    print(f"  sha256 {h['arm7']['sha256']}")
    print(f"  identical to upstream ANDE ARM7: {r['arm7_identical']}")
    print()
    print("NitroFS")
    print(f"  files {n['file_count']} (ANDE {v['ande_file_count']})   payload {n['payload_bytes']:,} B (ANDE {v['ande_payload_bytes']:,} B)")
    print(f"  paths: common {v['common_paths']}  identical {v['identical']}  changed {v['changed']}  only here {v['only_in_this_rom']}  only ANDE {v['only_in_ande']}")
    print()
    print("ARM9 functions vs upstream ANDE (same address, whole-function sha256)")
    print(f"  comparable {f['comparable_in_main_ram']} (skipped {f['skipped_outside_main_ram']} outside main RAM)")
    print(f"  byte-identical at same address {f['byte_identical_at_same_address']} ({f['matched_bytes']:,} B), last end {f['last_matched_end']}")
    print(f"  by class {f['matched_by_class']}")
    print()
    print("Verdict:", "ARM7 is shared with ANDE." if r["arm7_identical"] else "ARM7 differs from ANDE.")
    if v["only_in_this_rom"] or v["changed"]:
        print("         ARM9 and NitroFS are region-specific; see the JSON report for the file lists.")
    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(rep, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {args.json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
