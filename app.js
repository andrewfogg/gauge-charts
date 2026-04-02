// UI wiring: form handling, example data, live preview, download
import { resolvePalette, paletteNames } from "./colors.js";
import { renderGauge } from "./gauge.js";

const EXAMPLES = {
  "Gross Margin": {
    metric_name: "Gross Margin",
    current_year: 42.3,
    prior_year: 38.7,
    current_year_label: "2025",
    prior_year_label: "2024",
    unit: "%",
    formula: "(Revenue - Cost of Sales) / Revenue",
    lower_quartile: 22.5,
    median: 35.8,
    upper_quartile: 51.4,
    benchmarked_against: "All Data",
    natural_min: 0,
    natural_max: 100,
  },
  "Debtor Days": {
    metric_name: "Debtor Days",
    current_year: 58.2,
    prior_year: 51.9,
    current_year_label: "2025",
    prior_year_label: "2024",
    unit: " days",
    formula: "(Trade Debtors \u00d7 365) / Revenue",
    lower_quartile: 14.3,
    median: 41.6,
    upper_quartile: 68.5,
    benchmarked_against: "All Data",
  },
  "Return on Capital Employed": {
    metric_name: "Return on Capital Employed",
    current_year: 11.4,
    prior_year: -2.8,
    current_year_label: "2025",
    prior_year_label: "2024",
    unit: "%",
    formula: "Operating Profit / (Total Assets - Current Liabilities)",
    lower_quartile: -8.1,
    median: 5.3,
    upper_quartile: 18.7,
    benchmarked_against: "Industry and Size",
  },
  "Revenue Growth": {
    metric_name: "Revenue Growth",
    current_year: 8.5,
    prior_year: -3.2,
    current_year_label: "2025",
    prior_year_label: "2024",
    unit: "%",
    formula: "(CY Revenue - PY Revenue) / PY Revenue",
    lower_quartile: -21.4,
    median: 3.6,
    upper_quartile: 47.8,
    benchmarked_against: "Industry and Size",
  },
};

const FORM_FIELDS = [
  "metric_name",
  "current_year",
  "prior_year",
  "current_year_label",
  "prior_year_label",
  "unit",
  "formula",
  "lower_quartile",
  "median",
  "upper_quartile",
  "benchmarked_against",
  "natural_min",
  "natural_max",
];

const NUMBER_FIELDS = [
  "current_year",
  "prior_year",
  "lower_quartile",
  "median",
  "upper_quartile",
  "natural_min",
  "natural_max",
];

const REQUIRED_NUMBERS = [
  "current_year",
  "prior_year",
  "lower_quartile",
  "median",
  "upper_quartile",
];

function readFormData() {
  const metric = {};
  for (const field of FORM_FIELDS) {
    const el = document.getElementById(field);
    const val = el.value.trim();
    if (NUMBER_FIELDS.includes(field)) {
      if (val === "") continue; // skip empty optional fields
      const num = parseFloat(val);
      if (isNaN(num)) continue;
      metric[field] = num;
    } else if (field === "unit") {
      // Preserve leading space in unit (e.g. " days" vs "%")
      metric[field] = el.value;
    } else {
      metric[field] = val;
    }
  }
  return metric;
}

function populateForm(metric) {
  for (const field of FORM_FIELDS) {
    const el = document.getElementById(field);
    if (metric[field] != null) {
      el.value = metric[field];
    } else {
      el.value = "";
    }
  }
}

function isValid(metric) {
  for (const field of REQUIRED_NUMBERS) {
    if (metric[field] == null || isNaN(metric[field])) return false;
  }
  if (!metric.metric_name) return false;
  if (!metric.unit) return false;
  return true;
}

function render() {
  const metric = readFormData();
  if (!isValid(metric)) return;

  const paletteName = document.getElementById("palette").value;
  const mode = document.getElementById("mode").value;
  const scale = document.getElementById("scale").checked;

  try {
    const palette = resolvePalette(paletteName);
    const canvas = document.getElementById("gauge-canvas");
    renderGauge(canvas, metric, palette, { mode, scale });
  } catch (e) {
    console.error("Render error:", e);
  }
}

function onExampleSelect(e) {
  const name = e.target.value;
  if (!name || !EXAMPLES[name]) return;
  populateForm(EXAMPLES[name]);
  render();
  // Reset dropdown to placeholder
  e.target.value = "";
}

function onDownload() {
  const canvas = document.getElementById("gauge-canvas");
  const metric = readFormData();
  const name = (metric.metric_name || "gauge")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_");

  const link = document.createElement("a");
  link.download = `${name}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function init() {
  // Populate palette dropdown
  const paletteSelect = document.getElementById("palette");
  for (const name of paletteNames()) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    if (name === "twilight") opt.selected = true;
    paletteSelect.appendChild(opt);
  }

  // Populate example dropdown
  const exampleSelect = document.getElementById("example-selector");
  for (const name of Object.keys(EXAMPLES)) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    exampleSelect.appendChild(opt);
  }

  // Load first example
  populateForm(EXAMPLES["Gross Margin"]);

  // Event listeners — live update on every change
  for (const field of FORM_FIELDS) {
    document.getElementById(field).addEventListener("input", render);
  }
  document.getElementById("palette").addEventListener("change", render);
  document.getElementById("mode").addEventListener("change", render);
  document.getElementById("scale").addEventListener("change", render);
  document.getElementById("example-selector").addEventListener("change", onExampleSelect);
  document.getElementById("download-btn").addEventListener("click", onDownload);

  // Initial render
  render();
}

// Wait for fonts to load before first render
document.addEventListener("DOMContentLoaded", () => {
  document.fonts.ready.then(init);
});
