"""Reproduce the original NVIDIA SimReady packages. Python 3.10+ and curl."""
import argparse
import concurrent.futures
import hashlib
import json
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import quote

REPO = "nvidia/isaacsim-assets"
REV = "c74182d26508a5dcc5fffe8c0915d95f01a19947"
URL = f"https://huggingface.co/datasets/{REPO}/resolve/{REV}/"
API = f"https://huggingface.co/api/datasets/{REPO}/revision/{REV}?blobs=true"
OUT = Path(__file__).resolve().parent
REMOTE = {"svh-left", "svh-right"}
MODELS = {
    "hand-e": "robotiq_hand_e_robotiq_hand_e_base",
    "2f-85": "robotiq_2f_85",
    "2f-140": "robotiq_2f_140",
    "egk-25": "schunk_egk_25_schunk_egk_25",
    "egu-50": "schunk_egu_50_schunk_egu_50",
    "ezu-35": "schunk_ezu_35_schunk_ezu_35",
    "inspire-rh56": "inspirerobots_inspire_hand_rh56dfx_right_inspire_hand",
    "ability-left-large": "psyonic_ability_hand_left_large",
    "ability-left-small": "psyonic_ability_hand_left_small",
    "ability-right-large": "psyonic_ability_hand_right_large",
    "ability-right-small": "psyonic_ability_hand_right_small",
    "allegro": "wonikrobotics_allegrohand_allegro",
    "svh-left": "schunk_svh_flat_l_svh_flat_l_v2",
    "svh-right": "schunk_svh_flat_r_svh_flat_r_v2",
}


def download(url, path):
    subprocess.run(["curl", "--fail", "--location", "--silent", "--show-error",
                    "--retry", "4", "--max-time", "180", "--proto", "=https",
                    "--output", str(path), url], check=True)


def checked(data, item):
    if len(data) != item["size"]:
        return False
    if "lfs" in item:
        return hashlib.sha256(data).hexdigest() == item["lfs"]["sha256"]
    # Ordinary Git blobs include a typed length header in their object ID.
    blob = f"blob {len(data)}\0".encode() + data
    return hashlib.sha1(blob).hexdigest() == item["blobId"]


def inventory(work, offline):
    path = work / "isaacsim-pinned-blobs.json"
    if not offline:
        download(API, path)
    data = json.loads(path.read_bytes())
    if data["sha"] != REV or data["id"] != REPO:
        raise ValueError("Unexpected NVIDIA dataset revision")
    models = {k: {} for k in MODELS}
    for key, folder in MODELS.items():
        for item in data["siblings"]:
            name = item["rfilename"]
            if not name.startswith(folder + "/"):
                continue
            rel = name[len(folder) + 1:]
            if not rel or ":" in rel or "\\" in rel or ".." in PurePosixPath(rel).parts or PurePosixPath(rel).is_absolute():
                raise ValueError(name)
            models[key][rel] = item
        if not models[key] or len({p.casefold() for p in models[key]}) != len(models[key]):
            raise ValueError(folder)
    return models


def populate(work, models, offline):
    # Download shared materials, licenses and textures only once.
    blobs = {}
    for model in models.values():
        for item in model.values():
            blobs.setdefault(item["blobId"], []).append(item)

    def fetch(items):
        data = None
        for item in items:
            path = work / item["rfilename"]
            cached = path.read_bytes() if path.exists() else None
            if cached is not None and checked(cached, item):
                if data is None:
                    data = cached
                continue
            if offline:
                raise ValueError(f"Missing or modified original: {path}")
            path.parent.mkdir(parents=True, exist_ok=True)
            if data is None:
                with tempfile.TemporaryDirectory(dir=work) as tmp:
                    dest = Path(tmp) / "asset"
                    download(URL + quote(item["rfilename"]), dest)
                    data = dest.read_bytes()
            if not checked(data, item):
                raise ValueError(f"Size or digest mismatch: {path}")
            path.write_bytes(data)

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for i, _ in enumerate(pool.map(fetch, blobs.values()), 1):
            if i % 50 == 0:
                print(f"{i}/{len(blobs)} source blobs verified", flush=True)


def verify_package(base, items, hashes):
    # Check both NVIDIA manifests in addition to the repository blob IDs.
    prefix = ".metadata/com.nvidia.simready."
    manifest = json.loads((base / "com.nvidia.simready.packaging.json").read_bytes())
    [root] = json.loads((base / (prefix + "root_usds.json")).read_bytes())["entries"]
    bom = json.loads((base / (prefix + "packaging.bom.json")).read_bytes())["items"]
    expected = {p["relative_path"]: p["hash"]["sha256"] for p in bom}
    expected.update({".metadata/" + p["name"]: p["hash"]["sha256"]
                     for p in manifest["metadata"]})
    payloads = {p for p in items if not p.startswith(".metadata/") and p != "com.nvidia.simready.packaging.json"}
    if not payloads.issubset(expected) or not expected.keys() <= items.keys() or root not in payloads:
        raise ValueError(f"Incomplete package: {base}")
    for name in sorted(items):
        data = (base / name).read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        if not checked(data, items[name]) or expected.get(name, digest) != digest:
            raise ValueError(f"Changed original: {base}/{name}")
        hashes.append(f"{digest}  {base.name}/{name}\n")
    return root, manifest["license"]


def package(work, out, models, temporary):
    index = {}
    hashes = []
    out.mkdir(parents=True, exist_ok=True)
    licenses = out / "licenses"
    licenses.mkdir(exist_ok=True)
    texts = {}
    for key, items in models.items():
        folder = MODELS[key]
        base = work / folder
        root, license_id = verify_package(base, items, hashes)
        if license_id != ("BSD-2-Clause" if key == "allegro" else "CC-BY-4.0"):
            raise ValueError(f"Review license {key}: {license_id}")
        for filename, label in ((".metadata/license.txt", license_id), ("materials/mdl/license.txt", "NVIDIA-MDL")):
            text = (base / filename).read_bytes()
            if texts.setdefault(label, text) != text:
                raise ValueError(f"Different license text: {folder}/{filename}")
        thumb = f".thumbs/256x256/{root}.png"
        shutil.copyfile(base / thumb, out / f"{key}.png")
        # SVH textures are large. Publish their official thumbnails and
        # catalog entries only, but verify the same ZIP in a temporary folder.
        dest = (temporary if key in REMOTE else out) / f"{key}.zip"
        with zipfile.ZipFile(dest, "w") as archive:
            for name in sorted(items):
                data = (base / name).read_bytes()
                info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        digest = hashlib.sha256(dest.read_bytes()).hexdigest()
        index[key] = {"folder": folder, "root": root, "license": license_id, "sha256": digest}
        if key in REMOTE:
            index[key]["remote"] = True
        print(key, license_id, len(items), dest.stat().st_size, flush=True)
    for label, text in texts.items():
        (licenses / f"{label}.txt").write_bytes(text)
    (out / "index.json").write_bytes((json.dumps(index, indent=2) + "\n").encode())
    (out / "SHA256SUMS").write_bytes("".join(hashes).encode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True, help="Source cache outside the checkout")
    parser.add_argument("--output", type=Path, default=OUT)
    parser.add_argument("--offline", action="store_true", help="Recheck the cache without network access")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    models = inventory(args.cache, args.offline)
    populate(args.cache, models, args.offline)
    with tempfile.TemporaryDirectory(dir=args.cache) as tmp:
        package(args.cache, args.output, models, Path(tmp))


if __name__ == "__main__":
    main()
