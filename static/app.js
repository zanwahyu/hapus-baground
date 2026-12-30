const state = {
  file: null,
  mode: "remove_bg",
  scale: 2,
  sharpness: 1.6,
  denoise: 0.2,
  texture: 0.45,
  bgModel: "isnet-general-use",
  bgColor: "transparent",
  outputFormat: "png",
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
document.querySelectorAll(".format-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".format-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.outputFormat = btn.dataset.format;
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
    origSizeBadge.textContent = `Asli: ${tempImg.width} × ${tempImg.height} px`;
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

// Process image
processBtn.addEventListener("click", async () => {
  if (!state.file) return;
  hideStatus();

  const formData = new FormData();
  formData.append("file", state.file);
  formData.append("mode", state.mode);
  formData.append("scale", String(state.scale));
  formData.append("sharpness", String(state.sharpness));
  formData.append("denoise", String(state.denoise));
  formData.append("texture", String(state.texture));
  formData.append("bg_model", state.bgModel);
  formData.append("bg_color", state.bgColor);
  formData.append("output_format", state.outputFormat);

  processBtn.disabled = true;
  loadingOverlay.classList.remove("hidden");
  loadingText.textContent =
    state.mode === "hd"
      ? "Meningkatkan resolusi & ketajaman HD..."
      : "Memproses foto dengan AI (pertama kali bisa agak lama saat unduh model)...";

  try {
    const res = await fetch("/api/process", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      let errMsg = "Terjadi kesalahan saat memproses foto.";
      try {
        const data = await res.json();
        if (data.detail) errMsg = data.detail;
      } catch (_) {}
      throw new Error(errMsg);
    }

    const blob = await res.blob();
    if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
    state.resultUrl = URL.createObjectURL(blob);

    afterImg.src = state.resultUrl;
    beforeLayer.style.clipPath = "inset(0 50% 0 0)";
    afterLayer.style.clipPath = "inset(0 0 0 50%)";
    compareDivider.style.left = "50%";
    compareDivider.classList.remove("hidden");
    tagAfter.classList.remove("hidden");

    const origSize = res.headers.get("X-Original-Size");
    const outSize = res.headers.get("X-Output-Size");
    if (origSize) origSizeBadge.textContent = `Asli: ${origSize.replace("x", " × ")} px`;
    if (outSize) {
      outSizeBadge.textContent = `Hasil: ${outSize.replace("x", " × ")} px`;
      outSizeBadge.classList.remove("hidden");
    }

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
    showStatus(err.message, "error");
  } finally {
    loadingOverlay.classList.add("hidden");
    processBtn.disabled = false;
  }
});

updateModeVisibility();
