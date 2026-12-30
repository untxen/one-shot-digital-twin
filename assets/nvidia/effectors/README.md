# Original SimReady end effectors

The catalog uses [NVIDIA Isaac Sim assets, revision `c74182d26508a5dcc5fffe8c0915d95f01a19947`](https://huggingface.co/datasets/nvidia/isaacsim-assets/tree/c74182d26508a5dcc5fffe8c0915d95f01a19947). [index.json](index.json) identifies the exact source folder and entry layer for each model.

| Author credited in the USD | Models | Asset license |
| --- | --- | --- |
| Robotiq | Hand-E, 2F-85, 2F-140 | [CC BY 4.0](licenses/CC-BY-4.0.txt) |
| Schunk | EGK 25, EGU 50, EZU 35, SVH left and right | [CC BY 4.0](licenses/CC-BY-4.0.txt) |
| InspireRobots | Inspire RH56DFX right hand | [CC BY 4.0](licenses/CC-BY-4.0.txt) |
| Psyonic | Ability Hand, left and right, large and small | [CC BY 4.0](licenses/CC-BY-4.0.txt) |
| WonikRobotics | Allegro Hand | [BSD-2-Clause, © 2016 SimLab](licenses/BSD-2-Clause.txt) |

The ZIP archives preserve the original bytes and relative paths of every file in each NVIDIA package, including USD layers, materials, metadata and licenses. The PNG previews are unmodified copies of the corresponding official thumbnails. The two SVH entries marked `remote` ship with previews only. Their source packages include large texture sets.

Each package retains its [NVIDIA Omniverse Core Materials notice](licenses/NVIDIA-MDL.txt), including the BSD-3-Clause terms and the MaterialX attribution. Retain the package notices and model credit when redistributing. See the [CC BY 4.0 attribution terms](https://creativecommons.org/licenses/by/4.0/).

## Reproduce the catalog

From the repository root, use Python 3.10 or later and curl.

```sh
python assets/nvidia/effectors/fetch.py --cache ../.asset-work
```

The script downloads the pinned revision's inventory and the 14 original model folders to the cache. It checks Git object IDs or LFS SHA-256 digests, then verifies each NVIDIA manifest and bill of materials. To rerun against that cache, add `--offline`. To inspect a separate build, add `--output ../.asset-work/repacked`.

[SHA256SUMS](SHA256SUMS) lists the original files relative to the dataset root. The `sha256` value in the index covers each deterministic ZIP, including the two temporary SVH archives. The published archives were packed with Python 3.12.16 and zlib 1.4. Other DEFLATE implementations may produce different archive digests for identical extracted files.
