"""Render transparent FABFORM carton art from the real site viewer.

Requires Pillow and Playwright Chromium. Run from any directory.
No live files are modified apart from assets/box-covers/*.webp.
"""
from argparse import ArgumentParser
import base64
from io import BytesIO
import mimetypes
from pathlib import Path
from urllib.parse import unquote, urlparse

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "http://fabform.invalid/"
OUTPUT = ROOT / "assets" / "box-covers"
parser = ArgumentParser(description=__doc__)
parser.add_argument("--model")
parser.add_argument("--chromium", help="Optional local Chromium executable")
options = parser.parse_args()
OUTPUT.mkdir(parents=True, exist_ok=True)

def serve(route):
    url = route.request.url
    target = (ROOT / (unquote(urlparse(url).path.lstrip("/")) or "index.html")).resolve()
    if not url.startswith(ORIGIN) or ROOT not in target.parents or not target.is_file():
        return route.fulfill(status=404, body="not found")
    if target == ROOT / "viewer.js":
        source = target.read_text(encoding="utf-8")
        replacements = [
            ("alpha:false,preserveDrawingBuffer", "alpha:true,preserveDrawingBuffer"),
            ("scene.background=new THREE.Color(0xe1e1db);", "scene.background=null;renderer.setClearColor(0x000000,0);"),
            ("ground.receiveShadow=true;scene.add(ground);", "ground.receiveShadow=true;"),
            ("const renderStudio=renderer.extensions.has('EXT_color_buffer_float')?studioPass(renderer):((s,c)=>renderer.render(s,c));", "const renderStudio=(s,c)=>renderer.render(s,c);"),
        ]
        for old, new in replacements:
            if old not in source:
                raise ValueError("Viewer capture hooks need to be updated: " + old)
            source = source.replace(old, new, 1)
        return route.fulfill(body=source, content_type="text/javascript")
    return route.fulfill(path=str(target), content_type=mimetypes.guess_type(target)[0] or "application/octet-stream")

with sync_playwright() as engine:
    browser = engine.chromium.launch(
        executable_path=options.chromium,
        args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
    )
    page = browser.new_page(viewport={"width": 1500, "height": 1050}, device_scale_factor=1)
    page.route("**/*", serve)
    page.goto(ORIGIN)
    ready = 'html[data-renderer="three"]'
    page.wait_for_selector(ready, state="attached", timeout=65000)
    page.add_style_tag(content="#stage{width:1040px!important;height:635px!important;min-height:635px!important;max-height:none!important} #viewport{width:100%;height:100%}")
    model_ids = page.locator("[data-model]").evaluate_all("(buttons)=>buttons.map(e=>e.dataset.model)")
    if options.model and options.model not in model_ids:
        parser.error("Unknown model ID: " + options.model)
    for model_id in [options.model] if options.model else model_ids:
        page.locator(f'[data-model="{model_id}"]').click()
        page.wait_for_selector(ready, state="attached", timeout=65000)
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        encoded = page.locator("#viewport canvas").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
        image = Image.open(BytesIO(base64.b64decode(encoded))).convert("RGBA")
        bbox = image.getchannel("A").point(lambda n: 255 if n > 7 else 0).getbbox()
        if not bbox or not (4 <= bbox[0] < bbox[2] <= image.width - 4 and 4 <= bbox[1] < bbox[3] <= image.height - 4):
            raise ValueError(f"{model_id}: transparent model exceeds the canvas: {bbox}")
        x, y, right, bottom = bbox
        image = image.crop((x-4, y-4, right+4, bottom+4))
        image.thumbnail((750, 455), Image.Resampling.LANCZOS)
        output = OUTPUT / f"{model_id}.webp"
        image.save(output, quality=86, method=6)
        print(model_id, output.stat().st_size)
    browser.close()
