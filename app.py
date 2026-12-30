import io
import os
from pathlib import Path
from typing import Literal, Optional

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from PIL import Image

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="FotoStudio AI - Hapus Background & HD Upscaler")

# Lazy-loaded rembg sessions keyed by model name
_rembg_sessions: dict = {}


def get_rembg_session(model_name: str = "isnet-general-use"):
    if model_name not in _rembg_sessions:
        from rembg import new_session

        _rembg_sessions[model_name] = new_session(model_name)
    return _rembg_sessions[model_name]


def remove_background_clean(raw_bytes: bytes, bg_model: str = "isnet-general-use") -> Image.Image:
    """Remove background with alpha matting and smooth anti-aliased edge refinement."""
    from rembg import remove

    session = get_rembg_session(bg_model)
    try:
        removed_bytes = remove(
            raw_bytes,
            session=session,
            alpha_matting=True,
            alpha_matting_foreground_threshold=240,
            alpha_matting_background_threshold=15,
            alpha_matting_erode_size=8,
        )
    except Exception:
        # Fallback if alpha matting cannot solve on uniform/tiny masks
        removed_bytes = remove(raw_bytes, session=session)

    rgba = Image.open(io.BytesIO(removed_bytes)).convert("RGBA")
    arr = np.array(rgba)
    alpha = arr[:, :, 3]

    # Gentle 0.6px Gaussian feathering on alpha to eliminate jagged/staircase edges
    alpha_smooth = cv2.GaussianBlur(alpha, (3, 3), sigmaX=0.6)
    # Keep solid interior 100% opaque and clean near-zero noise
    alpha_smooth = np.where(alpha > 245, 255, alpha_smooth)
    alpha_smooth = np.where(alpha_smooth < 8, 0, alpha_smooth).astype(np.uint8)
    arr[:, :, 3] = alpha_smooth

    return Image.fromarray(arr, mode="RGBA")


def hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    cleaned = hex_color.strip().lstrip("#")
    if len(cleaned) == 3:
        cleaned = "".join(c * 2 for c in cleaned)
    if len(cleaned) != 6:
        raise ValueError("Invalid hex color")
    return tuple(int(cleaned[i : i + 2], 16) for i in (0, 2, 4))


def enhance_hd_rgba(
    pil_img: Image.Image,
    scale: int = 2,
    sharpness: float = 1.6,
    denoise: float = 0.2,
    texture: float = 0.45,
) -> Image.Image:
    """Progressive multi-scale HD/4K upscaler with edge-preserving clarity and detail boost."""
    has_alpha = pil_img.mode in ("RGBA", "LA") or (
        pil_img.mode == "P" and "transparency" in pil_img.info
    )
    rgba = pil_img.convert("RGBA")
    arr = np.array(rgba)

    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3] if has_alpha else None

    h, w = rgb.shape[:2]
    # Allow up to 4096px (true 4K UHD) while keeping memory safe
    max_dim = 4096
    target_w = w * scale
    target_h = h * scale
    if max(target_w, target_h) > max_dim:
        ratio = max_dim / float(max(target_w, target_h))
        target_w = max(1, int(target_w * ratio))
        target_h = max(1, int(target_h * ratio))

    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

    # 1. Edge-preserving smooth denoise (cleans noise/grain while keeping edges sharp)
    if denoise > 0.02:
        sigma_r = max(0.08, min(0.35, denoise * 0.35))
        bgr = cv2.edgePreservingFilter(bgr, flags=1, sigma_s=24, sigma_r=sigma_r)

    # 2. Progressive 2x-step upscaling with intermediate edge sharpening
    if scale == 4 and max(target_w, target_h) > max(w, h) * 2:
        mid_w = min(target_w, w * 2)
        mid_h = min(target_h, h * 2)
        bgr = cv2.resize(bgr, (mid_w, mid_h), interpolation=cv2.INTER_LANCZOS4)
        mid_blur = cv2.GaussianBlur(bgr, (0, 0), sigmaX=0.9)
        bgr = cv2.addWeighted(bgr, 1.35, mid_blur, -0.35, 0)

    upscaled_bgr = cv2.resize(bgr, (target_w, target_h), interpolation=cv2.INTER_LANCZOS4)

    # 3. Local contrast & micro-clarity via CLAHE on L channel (LAB space)
    lab = cv2.cvtColor(upscaled_bgr, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
    l_enhanced = clahe.apply(l_ch)
    l_blended = cv2.addWeighted(l_ch, 0.45, l_enhanced, 0.55, 0)
    lab_enhanced = cv2.merge((l_blended, a_ch, b_ch))
    contrast_bgr = cv2.cvtColor(lab_enhanced, cv2.COLOR_LAB2BGR)

    # 4. Multi-scale unsharp masking (fine micro-detail + structural edge crispness)
    if sharpness > 1.0:
        strength = min(2.0, sharpness - 1.0)
        fine_blur = cv2.GaussianBlur(contrast_bgr, (0, 0), sigmaX=0.8)
        fine_detail = cv2.subtract(contrast_bgr, fine_blur)

        med_blur = cv2.GaussianBlur(contrast_bgr, (0, 0), sigmaX=2.2)
        med_detail = cv2.subtract(contrast_bgr, med_blur)

        sharpened_f = (
            contrast_bgr.astype(np.float32)
            + fine_detail.astype(np.float32) * (strength * 1.45)
            + med_detail.astype(np.float32) * (strength * 0.65)
        )
        sharpened_bgr = np.clip(sharpened_f, 0, 255).astype(np.uint8)
    else:
        sharpened_bgr = contrast_bgr

    # 5. Surface texture & micro-detail enhancement (smooth gradients + rich texture)
    if texture > 0.02:
        detail_bgr = cv2.detailEnhance(sharpened_bgr, sigma_s=10, sigma_r=0.14)
        tex_blend = min(0.65, texture * 0.65)
        sharpened_bgr = cv2.addWeighted(
            sharpened_bgr, 1.0 - tex_blend, detail_bgr, tex_blend, 0
        )

    # 6. Subtle vibrance boost so colors look clean and vivid
    hsv = cv2.cvtColor(sharpened_bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[:, :, 1] = np.clip(hsv[:, :, 1] * 1.08, 0, 255)
    sharpened_bgr = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)

    out_rgb = cv2.cvtColor(sharpened_bgr, cv2.COLOR_BGR2RGB)

    if alpha is not None:
        upscaled_alpha = cv2.resize(
            alpha, (target_w, target_h), interpolation=cv2.INTER_LANCZOS4
        )
        out_rgba = np.dstack((out_rgb, upscaled_alpha))
        return Image.fromarray(out_rgba, mode="RGBA")

    return Image.fromarray(out_rgb, mode="RGB")


def apply_background(pil_img: Image.Image, bg_color: Optional[str]) -> Image.Image:
    """Composite transparent image onto a solid hex background color if requested."""
    if not bg_color or bg_color.lower() == "transparent":
        return pil_img

    rgb_color = hex_to_rgb(bg_color)
    rgba = pil_img.convert("RGBA")
    background = Image.new("RGBA", rgba.size, (*rgb_color, 255))
    composited = Image.alpha_composite(background, rgba)
    return composited.convert("RGB")


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/process")
async def process_image(
    file: UploadFile = File(...),
    mode: Literal["remove_bg", "hd", "both"] = Form("remove_bg"),
    scale: int = Form(2),
    sharpness: float = Form(1.6),
    denoise: float = Form(0.2),
    texture: float = Form(0.45),
    bg_model: Literal["isnet-general-use", "isnet-anime"] = Form("isnet-general-use"),
    bg_color: str = Form("transparent"),
    output_format: Literal["png", "jpeg", "webp"] = Form("png"),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File harus berupa gambar.")

    if scale not in (2, 4):
        raise HTTPException(status_code=400, detail="Skala HD harus 2 atau 4.")

    raw_bytes = await file.read()
    if len(raw_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Ukuran file maksimal 25 MB.")

    try:
        orig_img = Image.open(io.BytesIO(raw_bytes))
        orig_img.load()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Gagal membaca gambar: {exc}")

    orig_w, orig_h = orig_img.size
    result_img = orig_img

    if mode in ("remove_bg", "both"):
        result_img = remove_background_clean(raw_bytes, bg_model=bg_model)

    if mode in ("hd", "both"):
        result_img = enhance_hd_rgba(
            result_img,
            scale=scale,
            sharpness=sharpness,
            denoise=denoise,
            texture=texture,
        )

    if mode in ("remove_bg", "both") and bg_color != "transparent":
        try:
            result_img = apply_background(result_img, bg_color)
        except ValueError:
            raise HTTPException(status_code=400, detail="Format warna background tidak valid.")

    out_w, out_h = result_img.size

    buf = io.BytesIO()
    fmt = output_format.upper()
    if fmt == "JPEG":
        if result_img.mode == "RGBA":
            result_img = apply_background(result_img, "#ffffff")
        result_img.convert("RGB").save(buf, format="JPEG", quality=95, optimize=True)
        media_type = "image/jpeg"
    elif fmt == "WEBP":
        result_img.save(buf, format="WEBP", quality=95, method=6)
        media_type = "image/webp"
    else:
        result_img.save(buf, format="PNG", optimize=True)
        media_type = "image/png"

    buf.seek(0)
    headers = {
        "X-Original-Size": f"{orig_w}x{orig_h}",
        "X-Output-Size": f"{out_w}x{out_h}",
    }
    return Response(content=buf.getvalue(), media_type=media_type, headers=headers)


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
def index():
    return FileResponse(str(STATIC_DIR / "index.html"))
