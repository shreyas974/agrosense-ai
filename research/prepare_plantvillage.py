"""Download and prepare a deduplicated PlantVillage Tomato leaf dataset.

Dataset source: spMohanty/PlantVillage-Dataset (public academic dataset, raw/color).
Never commits images or manifests to git (stored under gitignored datasets/).
Deduplicates near-duplicate images via 64-bit dHash BEFORE stratified splitting so
near-duplicates cannot cross train/val/test boundaries.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import io
import json
import random
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from PIL import Image

REPO_OWNER = "spMohanty"
REPO_NAME = "PlantVillage-Dataset"
REPO_BRANCH = "master"

CLASS_MAP: dict[str, str] = {
    "Tomato___healthy": "tomato_healthy",
    "Tomato___Early_blight": "tomato_early_blight",
    "Tomato___Late_blight": "tomato_late_blight",
    "Tomato___Bacterial_spot": "tomato_bacterial_spot",
}

CLASS_DISPLAY: dict[str, dict[str, str]] = {
    "tomato_healthy": {
        "en": "Healthy Tomato Leaf",
        "kn": "ಆರೋಗ್ಯಕರ ಟೊಮೆಟೊ ಎಲೆ",
    },
    "tomato_early_blight": {
        "en": "Tomato Early Blight",
        "kn": "ಟೊಮೆಟೊ ಆರಂಭಿಕ ಬ್ಲೈಟ್ ರೋಗ",
    },
    "tomato_late_blight": {
        "en": "Tomato Late Blight",
        "kn": "ಟೊಮೆಟೊ ತಡವಾದ ಬ್ಲೈಟ್ ರೋಗ",
    },
    "tomato_bacterial_spot": {
        "en": "Tomato Bacterial Spot",
        "kn": "ಟೊಮೆಟೊ ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ಚುಕ್ಕೆ ರೋಗ",
    },
}


def http_get_json(url: str, timeout: int = 30) -> Any:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "AgroSense-Research-Dataset-Prep/1.0",
            "Accept": "application/vnd.github+json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def http_get_bytes(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "AgroSense-Research-Dataset-Prep/1.0"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def compute_dhash(img: Image.Image, hash_size: int = 8) -> int:
    gray = img.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.BILINEAR)
    pixels = list(gray.get_flattened_data()) if hasattr(gray, "get_flattened_data") else list(gray.getdata())
    bits = 0
    bit_idx = 0
    for row in range(hash_size):
        row_start = row * (hash_size + 1)
        for col in range(hash_size):
            if pixels[row_start + col] > pixels[row_start + col + 1]:
                bits |= 1 << bit_idx
            bit_idx += 1
    return bits


def hamming_distance(a: int, b: int) -> int:
    return (a ^ b).bit_count()


def fetch_tomato_paths() -> tuple[str, dict[str, list[str]]]:
    """Walk only raw -> color -> target Tomato class subtrees (avoids 160k-entry recursive tree 500)."""
    commit_info = http_get_json(
        f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/commits/{REPO_BRANCH}"
    )
    commit_sha = commit_info["sha"]
    root_tree_sha = commit_info["commit"]["tree"]["sha"]

    def child_sha(tree_sha: str, name: str) -> str:
        data = http_get_json(
            f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/git/trees/{tree_sha}"
        )
        for entry in data.get("tree", []):
            if entry.get("path") == name and entry.get("type") == "tree":
                return str(entry["sha"])
        raise RuntimeError(f"Subtree '{name}' not found under tree {tree_sha}")

    raw_sha = child_sha(root_tree_sha, "raw")
    color_sha = child_sha(raw_sha, "color")
    color_tree = http_get_json(
        f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/git/trees/{color_sha}"
    )

    folder_shas = {
        entry["path"]: entry["sha"]
        for entry in color_tree.get("tree", [])
        if entry.get("type") == "tree" and entry.get("path") in CLASS_MAP
    }

    candidates_by_class: dict[str, list[str]] = defaultdict(list)
    for folder, label in CLASS_MAP.items():
        if folder not in folder_shas:
            raise RuntimeError(f"Expected PlantVillage folder raw/color/{folder} not found.")
        sub = http_get_json(
            f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/git/trees/{folder_shas[folder]}"
        )
        for entry in sub.get("tree", []):
            if entry.get("type") == "blob" and entry["path"].lower().endswith((".jpg", ".jpeg", ".png")):
                candidates_by_class[label].append(f"raw/color/{folder}/{entry['path']}")
    return commit_sha, candidates_by_class


def download_one(
    commit_sha: str,
    repo_path: str,
    dest_path: Path,
) -> dict[str, Any] | None:
    encoded_path = urllib.parse.quote(repo_path)
    raw_url = f"https://raw.githubusercontent.com/{REPO_OWNER}/{REPO_NAME}/{commit_sha}/{encoded_path}"
    for attempt in range(3):
        try:
            data = http_get_bytes(raw_url, timeout=30)
            with Image.open(io.BytesIO(data)) as im:
                im.verify()
            with Image.open(io.BytesIO(data)) as im:
                rgb = im.convert("RGB")
                dhash = compute_dhash(rgb)
                width, height = rgb.size
            dest_path.parent.mkdir(parents=True, exist_ok=True)
            dest_path.write_bytes(data)
            return {
                "repoPath": repo_path,
                "sha256": hashlib.sha256(data).hexdigest(),
                "dhash": dhash,
                "width": width,
                "height": height,
                "bytes": len(data),
            }
        except (urllib.error.URLError, TimeoutError, OSError, ValueError):
            if attempt == 2:
                return None
            time.sleep(0.5 * (attempt + 1))
    return None


def deduplicate_records(
    records: list[dict[str, Any]],
    max_hamming: int = 4,
) -> tuple[list[dict[str, Any]], int]:
    kept: list[dict[str, Any]] = []
    seen_sha: set[str] = set()
    kept_hashes: list[int] = []
    removed = 0
    for rec in records:
        if rec["sha256"] in seen_sha:
            removed += 1
            continue
        h = rec["dhash"]
        if any(hamming_distance(h, prev) <= max_hamming for prev in kept_hashes):
            removed += 1
            continue
        seen_sha.add(rec["sha256"])
        kept_hashes.append(h)
        kept.append(rec)
    return kept, removed


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare PlantVillage Tomato dataset.")
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("datasets/plantvillage_tomato"),
        help="Destination directory (must remain gitignored).",
    )
    parser.add_argument(
        "--per-class",
        type=int,
        default=150,
        help="Target candidate downloads per Tomato class before dedup.",
    )
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--workers", type=int, default=12)
    parser.add_argument("--max-hamming", type=int, default=4)
    args = parser.parse_args()

    out_dir: Path = args.out_dir
    images_dir = out_dir / "images"
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"Fetching PlantVillage Tomato subtrees from {REPO_OWNER}/{REPO_NAME}...", flush=True)
    commit_sha, candidates_by_class = fetch_tomato_paths()
    print(f"Resolved commit SHA: {commit_sha}", flush=True)

    rng = random.Random(args.seed)
    available_counts: dict[str, int] = {}
    selected_downloads: list[tuple[str, str, Path]] = []

    for label in sorted(CLASS_MAP.values()):
        paths = sorted(candidates_by_class[label])
        available_counts[label] = len(paths)
        if not paths:
            raise RuntimeError(f"No images found for class {label}")
        rng.shuffle(paths)
        chosen = paths[: args.per_class]
        for idx, repo_path in enumerate(chosen):
            ext = Path(repo_path).suffix.lower() or ".jpg"
            dest = images_dir / label / f"{label}_{idx:04d}{ext}"
            selected_downloads.append((label, repo_path, dest))

    print(
        f"Downloading {len(selected_downloads)} real PlantVillage tomato images "
        f"across {len(CLASS_MAP)} classes...",
        flush=True,
    )
    downloaded_by_class: dict[str, list[dict[str, Any]]] = defaultdict(list)
    failed = 0

    def task(item: tuple[str, str, Path]) -> tuple[str, Path, dict[str, Any] | None]:
        label, repo_path, dest = item
        meta = download_one(commit_sha, repo_path, dest)
        return label, dest, meta

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        for i, (label, dest, meta) in enumerate(pool.map(task, selected_downloads), 1):
            if meta is None:
                failed += 1
            else:
                meta["label"] = label
                meta["relPath"] = str(dest.relative_to(out_dir))
                downloaded_by_class[label].append(meta)
            if i % 100 == 0 or i == len(selected_downloads):
                print(f"  progress: {i}/{len(selected_downloads)} (failed={failed})", flush=True)

    # Deduplicate across the ENTIRE set so near-duplicates cannot cross train/val/test.
    all_records = [rec for label in sorted(downloaded_by_class) for rec in downloaded_by_class[label]]
    deduped, removed_dups = deduplicate_records(all_records, max_hamming=args.max_hamming)
    kept_relpaths = {r["relPath"] for r in deduped}

    # Remove duplicate files from disk so folder stays clean.
    for rec in all_records:
        if rec["relPath"] not in kept_relpaths:
            p = out_dir / rec["relPath"]
            if p.exists():
                p.unlink()

    by_class: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for rec in deduped:
        by_class[rec["label"]].append(rec)

    splits: dict[str, list[dict[str, Any]]] = {"train": [], "val": [], "test": []}
    split_counts: dict[str, dict[str, int]] = {"train": {}, "val": {}, "test": {}}

    split_rng = random.Random(args.seed)
    for label in sorted(by_class):
        items = sorted(by_class[label], key=lambda r: r["sha256"])
        split_rng.shuffle(items)
        n = len(items)
        n_test = max(1, round(n * 0.15))
        n_val = max(1, round(n * 0.15))
        n_train = n - n_val - n_test
        train_items = items[:n_train]
        val_items = items[n_train : n_train + n_val]
        test_items = items[n_train + n_val :]
        splits["train"].extend(train_items)
        splits["val"].extend(val_items)
        splits["test"].extend(test_items)
        split_counts["train"][label] = len(train_items)
        split_counts["val"][label] = len(val_items)
        split_counts["test"][label] = len(test_items)

    # Assign opaque sample IDs to held-out test images (NO ground-truth labels in public catalog).
    test_sorted = sorted(splits["test"], key=lambda r: r["sha256"])
    split_rng.shuffle(test_sorted)
    public_catalog_entries: list[dict[str, Any]] = []
    for idx, rec in enumerate(test_sorted, 1):
        sample_id = f"PV-TOM-{idx:03d}"
        rec["sampleId"] = sample_id
        public_catalog_entries.append(
            {
                "sampleId": sample_id,
                "cropSpecies": "Tomato",
                "relPath": rec["relPath"],
                "width": rec["width"],
                "height": rec["height"],
                "provenance": f"PlantVillage ({REPO_OWNER}/{REPO_NAME}@{commit_sha[:10]}) held-out test image; label withheld from inference",
            }
        )

    manifest = {
        "datasetName": "PlantVillage Tomato (4-class color subset)",
        "sourceRepository": f"https://github.com/{REPO_OWNER}/{REPO_NAME}",
        "commitSha": commit_sha,
        "license": "CC0 / Public academic benchmark (Hughes & Salathe, 2015; spMohanty/PlantVillage-Dataset)",
        "preparedAtUtc": datetime.now(timezone.utc).isoformat(),
        "seed": args.seed,
        "dedupMethod": f"64-bit dHash (Hamming <= {args.max_hamming}) + SHA-256 exact match before splitting",
        "nearDuplicatesRemoved": removed_dups,
        "downloadFailures": failed,
        "classes": sorted(CLASS_MAP.values()),
        "classDisplay": CLASS_DISPLAY,
        "sourceAvailableCounts": available_counts,
        "splitCounts": split_counts,
        "totals": {k: len(v) for k, v in splits.items()},
        "splits": {
            split_name: [
                {
                    "sampleId": r.get("sampleId"),
                    "label": r["label"],
                    "relPath": r["relPath"],
                    "repoPath": r["repoPath"],
                    "sha256": r["sha256"],
                    "width": r["width"],
                    "height": r["height"],
                }
                for r in items
            ]
            for split_name, items in splits.items()
        },
    }

    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    (out_dir / "test_catalog_public.json").write_text(
        json.dumps(
            {
                "datasetName": manifest["datasetName"],
                "commitSha": commit_sha,
                "cropSpecies": "Tomato",
                "note": "Held-out test sample references without ground-truth labels for unbiased inference demos.",
                "samples": public_catalog_entries,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    print("Prepared PlantVillage Tomato dataset:", flush=True)
    print(json.dumps({"totals": manifest["totals"], "removed_dups": removed_dups, "splitCounts": split_counts}, indent=2))


if __name__ == "__main__":
    main()
