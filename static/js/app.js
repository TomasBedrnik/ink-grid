// Paper sizes in millimetres (portrait, width x height) — must mirror app.py.
const PAPER_SIZES_MM = {
  A3: [297.0, 420.0],
  A4: [210.0, 297.0],
  A5: [148.0, 210.0],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
};

const MAX_PREVIEW_HEIGHT = 620;

const form = document.getElementById("options-form");
const canvas = document.getElementById("preview");
const ctx = canvas.getContext("2d");
const errorEl = document.getElementById("error-message");
const generateBtn = document.getElementById("generate-btn");

const rangeDisplays = ["spacing", "lineWidth", "margin"];
for (const name of rangeDisplays) {
  const input = document.getElementById(name);
  const display = document.getElementById(`${name}-value`);
  input.addEventListener("input", () => {
    display.textContent = input.value;
    render();
  });
}

const colorInput = document.getElementById("color");
const colorValue = document.getElementById("color-value");
colorInput.addEventListener("input", () => {
  colorValue.textContent = colorInput.value;
  render();
});

for (const id of ["paper", "orientation"]) {
  document.getElementById(id).addEventListener("change", render);
}
for (const radio of form.querySelectorAll('input[name="pattern"]')) {
  radio.addEventListener("change", render);
}

function getOptions() {
  const data = new FormData(form);
  return {
    paper: data.get("paper"),
    orientation: data.get("orientation"),
    pattern: data.get("pattern"),
    spacing: parseFloat(data.get("spacing")),
    lineWidth: parseFloat(data.get("lineWidth")),
    margin: parseFloat(data.get("margin")),
    color: data.get("color"),
  };
}

function pageSizeMm(opts) {
  let [w, h] = PAPER_SIZES_MM[opts.paper];
  if (opts.orientation === "landscape") [w, h] = [h, w];
  return [w, h];
}

function render() {
  const opts = getOptions();
  const [pageWmm, pageHmm] = pageSizeMm(opts);

  const scale = MAX_PREVIEW_HEIGHT / pageHmm;
  const cssW = pageWmm * scale;
  const cssH = pageHmm * scale;
  const dpr = window.devicePixelRatio || 1;

  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  // Page background + border.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cssW - 1, cssH - 1);

  const spacing = opts.spacing * scale;
  const lineWidth = Math.max(opts.lineWidth * scale, 0.5);
  const margin = opts.margin * scale;

  const x0 = margin;
  const x1 = cssW - margin;
  const y0 = margin;
  const y1 = cssH - margin;

  if (x1 <= x0 || y1 <= y0) {
    return; // margin too large to draw anything meaningful
  }

  ctx.strokeStyle = opts.color;
  ctx.fillStyle = opts.color;
  ctx.lineWidth = lineWidth;

  if (opts.pattern === "lines" || opts.pattern === "grid") {
    for (let y = y0; y <= y1 + 1e-6; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
  }

  if (opts.pattern === "grid") {
    for (let x = x0; x <= x1 + 1e-6; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.stroke();
    }
  }

  if (opts.pattern === "dots") {
    const radius = Math.max(lineWidth / 2, 0.8);
    for (let y = y0; y <= y1 + 1e-6; y += spacing) {
      for (let x = x0; x <= x1 + 1e-6; x += spacing) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function showError(message) {
  if (!message) {
    errorEl.classList.add("hidden");
    errorEl.textContent = "";
    return;
  }
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showError("");
  const opts = getOptions();

  generateBtn.disabled = true;
  generateBtn.textContent = "Generating…";
  try {
    const response = await fetch("/api/generate-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || "Failed to generate PDF");
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ink-grid-${opts.pattern}-${opts.paper}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    showError(err.message);
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = "Generate PDF";
  }
});

render();
