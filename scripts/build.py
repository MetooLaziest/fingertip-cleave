"""Build the self-contained static site into dist/ using only Python's standard library."""
import hashlib
import io
from pathlib import Path
import shutil
import tarfile
import tempfile
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parent.parent
PACKAGE_URL = "https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.21.tgz"
PACKAGE_SHA256 = "343736570f433c0100ffc360dbe70f09cc502a5fc573f5cd95954692edc9cfde"
MODEL_URL = ("https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
             "hand_landmarker/float16/1/hand_landmarker.task")
MODEL_SHA256 = "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"
RUNTIME_FILES = (
    "vision_bundle.mjs",
    "wasm/vision_wasm_internal.js",
    "wasm/vision_wasm_internal.wasm",
    "wasm/vision_wasm_nosimd_internal.js",
    "wasm/vision_wasm_nosimd_internal.wasm",
)
SITE_FILES = (
    "index.html", "practice.html", "style.css", "battle-app.mjs", "blade-trail.mjs",
    "input-controls.mjs", "hand-input.mjs", "battle.mjs", "battle-view.mjs",
    "scene.mjs", "LICENSE", "THIRD_PARTY.md",
)


def fetch(url, digest):
    with urlopen(url, timeout=90) as response:
        content = response.read()
    if hashlib.sha256(content).hexdigest() != digest:
        raise ValueError(f"SHA-256 mismatch for {url}")
    return content


def build():
    # Download and verify before touching the previous site. Copy only files
    # that browsers need; the source checkout, .git/ and tests stay private.
    runtime = fetch(PACKAGE_URL, PACKAGE_SHA256)
    model = fetch(MODEL_URL, MODEL_SHA256)
    with tempfile.TemporaryDirectory(prefix=".cleave-build-", dir=ROOT) as tmp:
        stage = Path(tmp) / "site"
        vision = stage / "vendor/vision"
        (vision / "wasm").mkdir(parents=True)
        with tarfile.open(fileobj=io.BytesIO(runtime), mode="r:gz") as archive:
            for name in RUNTIME_FILES:
                with archive.extractfile("package/" + name) as source:
                    (vision / name).write_bytes(source.read())
        (stage / "vendor/hand_landmarker.task").write_bytes(model)
        shutil.copyfile(ROOT / "scripts/mediapipe-LICENSE.txt", stage / "vendor/mediapipe-LICENSE.txt")
        shutil.copytree(ROOT / "assets", stage / "assets")
        for name in SITE_FILES:
            shutil.copyfile(ROOT / name, stage / name)
        # Relative to this module so both an origin root and /repo-name/ work.
        (stage / "config.mjs").write_text(
            "export const handAssets = {\n"
            "  assetRoot: new URL('./vendor/vision', import.meta.url).href,\n"
            "  modelUrl: new URL('./vendor/hand_landmarker.task', import.meta.url).href\n"
            "};\n", encoding="utf-8")
        (stage / ".nojekyll").touch()
        dest = ROOT / "dist"
        if dest.exists():
            dest.rename(Path(tmp) / "previous")
        stage.rename(dest)
    print("Built dist/ with same-origin MediaPipe JS, WebAssembly and hand model.")


if __name__ == "__main__":
    build()
