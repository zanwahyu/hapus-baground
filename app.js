import { removeBackground } from "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm";

const state = {
  file: null,
  mode: "remove_bg",
  scale: 2,
  sharpness: 1.6,
  denoise: 0.2,
  texture: 0.45,
  bgModel: "isnet_fp16",
  bgColor: "transparent",
  outputFormat: "png",
  origWidth: 0,
  origHeight: 0,
  resizePreset: "original",
  resizeWidth: 0,
  resizeHeight: 0,
  lockRatio: true,
  resizeFit: "cover",
  resultUrl: null,
  beforeUrl: null,
};

const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const editorArea = document.getElementById("editorArea");
const beforeImg = document.getElementById("beforeImg");
const afterImg = document.getElementById("afterImg");
const beforeLayer = document.getElementById("beforeLayer");
const afterLayer = document.getElementById("afterLayer");
const compareDivider = document.getElementById("compareDivider");
const compareWrapper = document.getElementById("compareWrapper");
const processBtn = document.getElementById("processBtn");
const changePhotoBtn = document.getElementById("changePhotoBtn");
const downloadBtn = document.getElementById("downloadBtn");
const loadingOverlay = document.getElementById("loadingOverlay");
const loadingText = document.getElementById("loadingText");
const statusBox = document.getElementById("statusBox");
const origSizeBadge = document.getElementById("origSizeBadge");
const outSizeBadge = document.getElementById("outSizeBadge");
const tagAfter = document.getElementById("tagAfter");

const bgOptions = document.getElementById("bgOptions");
const hdOptions = document.getElementById("hdOptions");
const sharpnessRange = document.getElementById("sharpnessRange");
const denoiseRange = document.getElementById("denoiseRange");
const textureRange = document.getElementById("textureRange");
const sharpnessVal = document.getElementById("sharpnessVal");
const denoiseVal = document.getElementById("denoiseVal");
const textureVal = document.getElementById("textureVal");
const customBgColor = document.getElementById("customBgColor");
const viewToggleBtn = document.getElementById("viewToggleBtn");
const viewportMeta = document.getElementById("viewportMeta");
const resizeWidthInput = document.getElementById("resizeWidth");
const resizeHeightInput = document.getElementById("resizeHeight");
const lockRatioCheck = document.getElementById("lockRatioCheck");
const resizeFitGroup = document.getElementById("resizeFitGroup");

// Desktop / Responsive view toggle
function applyDesktopView(enabled) {
  document.body.classList.toggle("force-desktop", enabled);
  viewToggleBtn.classList.toggle("active", enabled);
  viewToggleBtn.textContent = enabled ? "📱 Kembali Otomatis" : "🖥️ Tampilan Desktop";
  if (viewportMeta) {
    viewportMeta.setAttribute(
      "content",
      enabled ? "width=1240, initial-scale=0.35, user-scalable=yes" : "width=device-width, initial-scale=1.0"
    );
  }
  localStorage.setItem("fotostudio_desktop_view", enabled ? "1" : "0");
}

if (viewToggleBtn) {
  const savedView = localStorage.getItem("fotostudio_desktop_view") === "1";
  applyDesktopView(savedView);
  viewToggleBtn.addEventListener("click", () => {
    const next = !document.body.classList.contains("force-desktop");
    applyDesktopView(next);
  });
}

function showStatus(message, type = "success") {
  statusBox.textContent = message;
  statusBox.className = `status-box ${type}`;
  statusBox.classList.remove("hidden");
}

function hideStatus() {
  statusBox.classList.add("hidden");
}

function updateModeVisibility() {
  bgOptions.classList.toggle("hidden", state.mode === "hd");
  hdOptions.classList.toggle("hidden", state.mode === "remove_bg");
}

// Mode tabs
document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.mode = btn.dataset.mode;
    updateModeVisibility();
  });
});

// Background model selector
document.querySelectorAll("[data-bg-model]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-bg-model]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.bgModel = btn.dataset.bgModel;
  });
});

// Background swatches
document.querySelectorAll(".swatch[data-color]").forEach((swatch) => {
  swatch.addEventListener("click", () => {
    document.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
    swatch.classList.add("active");
    state.bgColor = swatch.dataset.color;
  });
});

customBgColor.addEventListener("input", (e) => {
  document.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
  customBgColor.parentElement.classList.add("active");
  state.bgColor = e.target.value;
});

// HD scale buttons
document.querySelectorAll(".scale-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".scale-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.scale = Number(btn.dataset.scale);
  });
});

// Sliders
sharpnessRange.addEventListener("input", (e) => {
  state.sharpness = Number(e.target.value);
  sharpnessVal.textContent = state.sharpness.toFixed(2);
});

denoiseRange.addEventListener("input", (e) => {
  state.denoise = Number(e.target.value);
  denoiseVal.textContent = state.denoise.toFixed(2);
});

textureRange.addEventListener("input", (e) => {
  state.texture = Number(e.target.value);
  textureVal.textContent = state.texture.toFixed(2);
});

// Output format
document.querySelectorAll(".format-btn[data-format]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".format-btn[data-format]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.outputFormat = btn.dataset.format;
  });
});

// Resize presets & custom dimensions
function updateResizeFitVisibility() {
  const isOriginal = state.resizePreset === "original";
  resizeFitGroup.classList.toggle("hidden", isOriginal);
}

document.querySelectorAll(".preset-chip[data-preset]").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    const preset = chip.dataset.preset;
    state.resizePreset = preset;

    if (preset === "original") {
      if (state.origWidth > 0) {
        state.resizeWidth = state.origWidth;
        state.resizeHeight = state.origHeight;
        resizeWidthInput.value = state.origWidth;
        resizeHeightInput.value = state.origHeight;
      }
    } else {
      const [w, h] = preset.split("x").map(Number);
      state.resizeWidth = w;
      state.resizeHeight = h;
      resizeWidthInput.value = w;
      resizeHeightInput.value = h;
      // Fixed-aspect presets unlock ratio automatically so exact WxH is preserved
      state.lockRatio = false;
      lockRatioCheck.checked = false;
    }
    updateResizeFitVisibility();
  });
});

lockRatioCheck.addEventListener("change", (e) => {
  state.lockRatio = e.target.checked;
});

resizeWidthInput.addEventListener("input", () => {
  const w = Math.max(16, Math.min(4096, Number(resizeWidthInput.value) || 0));
  state.resizeWidth = w;
  state.resizePreset = "custom";
  document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
  if (state.lockRatio && state.origWidth > 0 && w > 0) {
    const h = Math.max(16, Math.round((w * state.origHeight) / state.origWidth));
    state.resizeHeight = h;
    resizeHeightInput.value = h;
  }
  updateResizeFitVisibility();
});

resizeHeightInput.addEventListener("input", () => {
  const h = Math.max(16, Math.min(4096, Number(resizeHeightInput.value) || 0));
  state.resizeHeight = h;
  state.resizePreset = "custom";
  document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
  if (state.lockRatio && state.origHeight > 0 && h > 0) {
    const w = Math.max(16, Math.round((h * state.origWidth) / state.origHeight));
    state.resizeWidth = w;
    resizeWidthInput.value = w;
  }
  updateResizeFitVisibility();
});

document.querySelectorAll("[data-fit]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-fit]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.resizeFit = btn.dataset.fit;
  });
});

// File loading
function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    showStatus("Mohon pilih file gambar (JPG, PNG, atau WEBP).", "error");
    return;
  }
  hideStatus();
  state.file = file;

  if (state.beforeUrl) URL.revokeObjectURL(state.beforeUrl);
  if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);

  state.beforeUrl = URL.createObjectURL(file);
  state.resultUrl = null;

  beforeImg.src = state.beforeUrl;
  afterImg.src = state.beforeUrl;
  beforeLayer.style.clipPath = "inset(0 0 0 0)";
  afterLayer.style.clipPath = "inset(0 0 0 100%)";
  compareDivider.classList.add("hidden");
  tagAfter.classList.add("hidden");
  downloadBtn.classList.add("hidden");
  outSizeBadge.classList.add("hidden");

  const tempImg = new Image();
  tempImg.onload = () => {
    state.origWidth = tempImg.width;
    state.origHeight = tempImg.height;
    origSizeBadge.textContent = `Asli: ${tempImg.width} × ${tempImg.height} px`;
    if (state.resizePreset === "original" || !state.resizeWidth) {
      state.resizeWidth = tempImg.width;
      state.resizeHeight = tempImg.height;
      resizeWidthInput.value = tempImg.width;
      resizeHeightInput.value = tempImg.height;
    }
  };
  tempImg.src = state.beforeUrl;

  dropzone.classList.add("hidden");
  editorArea.classList.remove("hidden");
  processBtn.disabled = false;
}

dropzone.addEventListener("click", () => fileInput.click());
changePhotoBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (e) => {
  if (e.target.files[0]) loadFile(e.target.files[0]);
});

dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("dragover");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("dragover");
});

dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
});

document.addEventListener("paste", (e) => {
  const items = e.clipboardData?.items || [];
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) loadFile(file);
      break;
    }
  }
});

// Before/After slider interaction
function setSliderPosition(clientX) {
  const rect = compareWrapper.getBoundingClientRect();
  const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
  const pct = (x / rect.width) * 100;
  beforeLayer.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  afterLayer.style.clipPath = `inset(0 0 0 ${pct}%)`;
  compareDivider.style.left = `${pct}%`;
}

let isDraggingSlider = false;
compareWrapper.addEventListener("pointerdown", (e) => {
  if (!state.resultUrl) return;
  isDraggingSlider = true;
  setSliderPosition(e.clientX);
});

window.addEventListener("pointermove", (e) => {
  if (!isDraggingSlider) return;
  setSliderPosition(e.clientX);
});

window.addEventListener("pointerup", () => {
  isDraggingSlider = false;
});

// Helpers for 100% browser processing
function blobToCanvas(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d").drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gagal memuat gambar di browser."));
    };
    img.src = url;
  });
}

// Multi-step high-quality upscale + Unsharp Mask + edge-preserving denoise
function hdEnhanceCanvas(srcCanvas, { scale, sharpness, denoise, texture }) {
  const MAX_EDGE = 4096;
  let targetW = Math.round(srcCanvas.width * scale);
  let targetH = Math.round(srcCanvas.height * scale);
  if (Math.max(targetW, targetH) > MAX_EDGE) {
    const ratio = MAX_EDGE / Math.max(targetW, targetH);
    targetW = Math.round(targetW * ratio);
    targetH = Math.round(targetH * ratio);
  }

  // Step-by-step 2x upscale for cleaner interpolation
  let current = srcCanvas;
  while (current.width * 1.5 < targetW) {
    const nextW = Math.min(targetW, current.width * 2);
    const nextH = Math.min(targetH, current.height * 2);
    const stepC = document.createElement("canvas");
    stepC.width = nextW;
    stepC.height = nextH;
    const sCtx = stepC.getContext("2d");
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = "high";
    sCtx.drawImage(current, 0, 0, nextW, nextH);
    current = stepC;
  }

  const outCanvas = document.createElement("canvas");
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const ctx = outCanvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(current, 0, 0, targetW, targetH);

  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imgData.data;
  const copy = new Uint8ClampedArray(data);

  const sharpAmount = Math.max(0, (sharpness - 1.0) * 0.85) + texture * 0.35;
  const denoiseMix = denoise * 0.45;

  // 3x3 Unsharp Mask + subtle edge-aware denoise
  for (let y = 1; y < targetH - 1; y++) {
    for (let x = 1; x < targetW - 1; x++) {
      const idx = (y * targetW + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        const avg =
          (copy[idx - 4 + c] +
            copy[idx + 4 + c] +
            copy[idx - targetW * 4 + c] +
            copy[idx + targetW * 4 + c]) *
          0.25;

        let val = center;
        if (denoiseMix > 0 && Math.abs(center - avg) < 18) {
          val = center + (avg - center) * denoiseMix;
        }
        val = val + (val - avg) * sharpAmount;
        data[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return outCanvas;
}

function compositeBackground(fgCanvas, bgColor, outputFormat) {
  const c = document.createElement("canvas");
  c.width = fgCanvas.width;
  c.height = fgCanvas.height;
  const ctx = c.getContext("2d");

  const effectiveBg =
    bgColor === "transparent" && outputFormat === "jpeg" ? "#ffffff" : bgColor;

  if (effectiveBg !== "transparent") {
    ctx.fillStyle = effectiveBg;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(fgCanvas, 0, 0);
  return c;
}

function resizeCanvasOutput(srcCanvas, targetW, targetH, fitMode, bgColor, outputFormat) {
  const c = document.createElement("canvas");
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const effectiveBg =
    bgColor === "transparent" && outputFormat === "jpeg" ? "#ffffff" : bgColor;
  if (effectiveBg !== "transparent") {
    ctx.fillStyle = effectiveBg;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  const sw = srcCanvas.width;
  const sh = srcCanvas.height;
  const scale =
    fitMode === "contain"
      ? Math.min(targetW / sw, targetH / sh)
      : Math.max(targetW / sw, targetH / sh);

  const dw = sw * scale;
  const dh = sh * scale;
  const dx = (targetW - dw) / 2;
  const dy = (targetH - dh) / 2;

  ctx.drawImage(srcCanvas, dx, dy, dw, dh);
  return c;
}

function canvasToBlob(canvas, mime, quality = 0.94) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Gagal membuat file hasil."))),
      mime,
      quality
    );
  });
}

// Process image 100% in browser
processBtn.addEventListener("click", async () => {
  if (!state.file) return;
  hideStatus();

  processBtn.disabled = true;
  loadingOverlay.classList.remove("hidden");
  loadingText.textContent =
    state.mode === "hd"
      ? "Meningkatkan resolusi & ketajaman HD di browser..."
      : "Memuat model AI (pertama kali ~40MB, setelahnya instan)...";

  try {
    const origCanvas = await blobToCanvas(state.file);
    const origW = origCanvas.width;
    const origH = origCanvas.height;

    let workCanvas = origCanvas;

    if (state.mode === "remove_bg" || state.mode === "both") {
      const removedBlob = await removeBackground(state.file, {
        model: state.bgModel,
        progress: (key, current, total) => {
          if (total > 0) {
            const pct = Math.min(100, Math.round((current / total) * 100));
            const label = key.includes("fetch") ? "Mengunduh model AI" : "Menghapus background";
            loadingText.textContent = `${label}: ${pct}%`;
          }
        },
      });
      workCanvas = await blobToCanvas(removedBlob);
    }

    if (state.mode === "hd" || state.mode === "both") {
      loadingText.textContent = "Meningkatkan resolusi & ketajaman HD...";
      await new Promise((r) => setTimeout(r, 20));
      workCanvas = hdEnhanceCanvas(workCanvas, {
        scale: state.scale,
        sharpness: state.sharpness,
        denoise: state.denoise,
        texture: state.texture,
      });
    }

    if (state.mode === "remove_bg" || state.mode === "both") {
      workCanvas = compositeBackground(workCanvas, state.bgColor, state.outputFormat);
    }

    if (
      state.resizePreset !== "original" &&
      state.resizeWidth >= 16 &&
      state.resizeHeight >= 16
    ) {
      workCanvas = resizeCanvasOutput(
        workCanvas,
        state.resizeWidth,
        state.resizeHeight,
        state.resizeFit,
        state.mode === "hd" ? "#0f172a" : state.bgColor,
        state.outputFormat
      );
    }

    const mimeMap = {
      png: "image/png",
      jpeg: "image/jpeg",
      webp: "image/webp",
    };
    const outBlob = await canvasToBlob(workCanvas, mimeMap[state.outputFormat] || "image/png");

    if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
    state.resultUrl = URL.createObjectURL(outBlob);

    afterImg.src = state.resultUrl;
    beforeLayer.style.clipPath = "inset(0 50% 0 0)";
    afterLayer.style.clipPath = "inset(0 0 0 50%)";
    compareDivider.style.left = "50%";
    compareDivider.classList.remove("hidden");
    tagAfter.classList.remove("hidden");

    origSizeBadge.textContent = `Asli: ${origW} × ${origH} px`;
    outSizeBadge.textContent = `Hasil: ${workCanvas.width} × ${workCanvas.height} px`;
    outSizeBadge.classList.remove("hidden");

    const baseName = state.file.name.replace(/\.[^.]+$/, "");
    downloadBtn.href = state.resultUrl;
    downloadBtn.download = `${baseName}-${state.mode}.${state.outputFormat}`;
    downloadBtn.classList.remove("hidden");

    const modeLabels = {
      remove_bg: "Hapus BG",
      hd: "HD-kan Foto (tanpa hapus BG)",
      both: "Hapus BG + HD",
    };
    showStatus(
      `Selesai (${modeLabels[state.mode]})! Geser garis tengah untuk membandingkan.`,
      "success"
    );
  } catch (err) {
    showStatus(err.message || "Terjadi kesalahan saat memproses foto.", "error");
  } finally {
    loadingOverlay.classList.add("hidden");
    processBtn.disabled = false;
  }
});

updateModeVisibility();
