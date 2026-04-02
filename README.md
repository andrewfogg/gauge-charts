# Gauge Chart Generator

A browser-based tool for generating publication-ready gauge charts from financial benchmark data. Enter your metric data, choose a colour palette, and download a PNG — no server, no install, no dependencies.

![Example gauge chart](example.png)

## What it does

Generates 180-degree gauge charts showing how a company's current and prior year values compare against industry benchmark quartiles. Each chart shows:

- Three coloured zones representing the lower quartile range, interquartile range, and upper quartile range
- Current year and prior year needle positions
- A calculated gauge range using a documented, transparent heuristic
- Configurable colour palettes (8 included — gradient and solid)

Designed for inclusion in board packs, financial presentations, and benchmark reports.

## Usage

Open [the live site](https://andrewfogg.github.io/gauge-charts/) or run it locally:

```bash
git clone https://github.com/andrewfogg/gauge-charts.git
cd gauge-charts
python3 -m http.server 8000
# Open http://localhost:8000
```

No build step. No npm. No node_modules. Just HTML, CSS, and JavaScript.

## Features

- **Live preview** — chart updates as you type
- **8 colour palettes** — gradient (twilight, frost, vivid, default) and solid (day, night, blue, purple)
- **Example data** — load sample metrics to see it working immediately
- **Download PNG** — high-resolution 2000x1300 output
- **Transparent methodology** — min/max calculation method annotated on each chart with superscript letters, with full methodology documentation built into the page
- **Brand fonts** — renders in Public Sans (Thin + Bold)

## How the gauge range is calculated

The benchmark data provides quartile values (25th, 50th, 75th percentile) but not a min or max. The tool calculates these using a three-method heuristic:

| Notation | Method | When |
|----------|--------|------|
| **a** | IQR-extrapolated | Default — assumes uniform density |
| **b** | Outlier-adjusted | When CY/PY falls outside Method A range |
| **c** | Natural bound | Known mathematical limits (e.g. 0-100%) |

Values are then rounded to clean, symmetric ranges. Full methodology is available in the collapsible section within the app.

## License

MIT
