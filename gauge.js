// Canvas rendering engine for gauge charts

import {
  valueToAngle,
  calculateMinMax,
  niceStep,
  formatValue,
} from "./gauge-math.js";
import { hexToRgb, lerpColor, rgbToHex } from "./colors.js";

// Convert [r,g,b] (0-1) to CSS color string
function rgbToCss(r, g, b) {
  return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
}

function drawGradientArc(ctx, cx, cy, outerR, innerR, angleStart, angleEnd, colorStops, nSteps = 50) {
  if (Math.abs(angleEnd - angleStart) < 0.01) return;

  // Normalise to array
  if (typeof colorStops === "string") colorStops = [colorStops, colorStops];
  const nSegments = colorStops.length - 1;
  const stepsPerSeg = Math.max(1, Math.floor(nSteps / nSegments));

  for (let seg = 0; seg < nSegments; seg++) {
    const segFracStart = seg / nSegments;
    const segFracEnd = (seg + 1) / nSegments;
    const segAngleStart = angleStart + segFracStart * (angleEnd - angleStart);
    const segAngleEnd = angleStart + segFracEnd * (angleEnd - angleStart);
    const cStart = colorStops[seg];
    const cEnd = colorStops[seg + 1];

    for (let i = 0; i < stepsPerSeg; i++) {
      const t0 = i / stepsPerSeg;
      const t1 = (i + 1) / stepsPerSeg;
      const a0 = segAngleStart + t0 * (segAngleEnd - segAngleStart);
      const a1 = segAngleStart + t1 * (segAngleEnd - segAngleStart);
      const [r, g, b] = lerpColor(cStart, cEnd, (t0 + t1) / 2);

      // Draw wedge slice — angles in radians, Canvas uses clockwise convention
      // Our angles are in degrees (math convention: CCW from +X axis)
      // Canvas Y is flipped, so we negate angles
      const radA0 = (-a0 * Math.PI) / 180;
      const radA1 = (-a1 * Math.PI) / 180;

      ctx.beginPath();
      ctx.arc(cx, cy, outerR, radA0, radA1, true);
      ctx.arc(cx, cy, innerR, radA1, radA0, false);
      ctx.closePath();
      ctx.fillStyle = rgbToCss(r, g, b);
      ctx.fill();
    }
  }
}

function drawSolidWedge(ctx, cx, cy, outerR, innerR, angleStart, angleEnd, fillColor, strokeColor, strokeWidth) {
  const radStart = (-angleStart * Math.PI) / 180;
  const radEnd = (-angleEnd * Math.PI) / 180;

  ctx.beginPath();
  ctx.arc(cx, cy, outerR, radStart, radEnd, true);
  ctx.arc(cx, cy, innerR, radEnd, radStart, false);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth || 1.5;
    ctx.stroke();
  }
}

function drawNeedle(ctx, cx, cy, innerR, outerR, angleDeg, color, ridgeColor, s) {
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  const x1 = cx + innerR * cosA;
  const y1 = cy - innerR * sinA; // Y flipped
  const x2 = cx + outerR * cosA;
  const y2 = cy - outerR * sinA;

  // Main needle line
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5 * (s / 120); // scale linewidth relative to canvas
  ctx.lineCap = "round";
  ctx.stroke();

  // Ridge line
  if (ridgeColor) {
    const totalLen = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
    const inset = 4 * (s / 120);
    if (totalLen > 2 * inset) {
      const fracStart = inset / totalLen;
      const fracEnd = 1 - inset / totalLen;
      ctx.beginPath();
      ctx.moveTo(x1 + fracStart * (x2 - x1), y1 + fracStart * (y2 - y1));
      ctx.lineTo(x1 + fracEnd * (x2 - x1), y1 + fracEnd * (y2 - y1));
      ctx.strokeStyle = ridgeColor;
      ctx.lineWidth = 0.5 * (s / 120);
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }

  // Tip circle
  const tipRadius = 3 * (s / 120);
  ctx.beginPath();
  ctx.arc(x2, y2, tipRadius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawNeedleLabel(ctx, cx, cy, outerR, angleDeg, label, color, bold, yNudge, fontSize) {
  const rad = (angleDeg * Math.PI) / 180;
  const x = cx + outerR * Math.cos(rad);
  const y = cy - outerR * Math.sin(rad) + yNudge;

  let align = "center";
  if (angleDeg > 105) align = "right";
  else if (angleDeg < 75) align = "left";

  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.font = `${bold ? 700 : 100} ${fontSize}px 'Public Sans', sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(label, x, y);
}

function drawMedianTick(ctx, cx, cy, innerR, outerR, angleDeg, color = "#FFFFFF") {
  const rad = (angleDeg * Math.PI) / 180;
  const band = outerR - innerR;
  const tickInner = innerR + band * 0.15;
  const tickOuter = outerR - band * 0.15;

  const x1 = cx + tickInner * Math.cos(rad);
  const y1 = cy - tickInner * Math.sin(rad);
  const x2 = cx + tickOuter * Math.cos(rad);
  const y2 = cy - tickOuter * Math.sin(rad);

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "butt";
  ctx.stroke();
}

function drawScale(ctx, cx, cy, outerR, gaugeMin, gaugeMax, unit, s) {
  const step = niceStep(gaugeMax - gaugeMin);
  const minorStep = step / 5;
  const fontSize = Math.round(6 * (s / 120));

  // Major ticks with labels
  let val = gaugeMin;
  while (val <= gaugeMax + step * 0.01) {
    const angle = valueToAngle(val, gaugeMin, gaugeMax);
    const rad = (angle * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);

    const tickInner = outerR + 0.02 * s;
    const tickOuter = outerR + 0.06 * s;
    ctx.beginPath();
    ctx.moveTo(cx + tickInner * cosA, cy - tickInner * sinA);
    ctx.lineTo(cx + tickOuter * cosA, cy - tickOuter * sinA);
    ctx.strokeStyle = "#CCCCCC";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Label
    const labelR = outerR + 0.10 * s;
    const lx = cx + labelR * cosA;
    const ly = cy - labelR * sinA;
    let ha = "center";
    if (angle > 120) ha = "right";
    else if (angle < 60) ha = "left";

    const labelVal = val === Math.floor(val) ? Math.floor(val) : Math.round(val * 10) / 10;
    ctx.textAlign = ha;
    ctx.textBaseline = "middle";
    ctx.font = `100 ${fontSize}px 'Public Sans', sans-serif`;
    ctx.fillStyle = "#BBBBBB";
    ctx.fillText(String(labelVal), lx, ly);

    val += step;
  }

  // Minor ticks
  val = gaugeMin;
  while (val <= gaugeMax + minorStep * 0.01) {
    const angle = valueToAngle(val, gaugeMin, gaugeMax);
    const rad = (angle * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);

    const tickInner = outerR + 0.02 * s;
    const tickOuter = outerR + 0.04 * s;
    ctx.beginPath();
    ctx.moveTo(cx + tickInner * cosA, cy - tickInner * sinA);
    ctx.lineTo(cx + tickOuter * cosA, cy - tickOuter * sinA);
    ctx.strokeStyle = "#DDDDDD";
    ctx.lineWidth = 2;
    ctx.stroke();

    val += minorStep;
  }
}

function drawLegend(ctx, cx, baseY, legendItems, textColor, fontSize) {
  const swatchW = fontSize * 1.0;
  const swatchH = fontSize * 0.85;
  const spacing = fontSize * 1.5;
  const swatchX = cx - fontSize * 5;
  const textX = swatchX + swatchW + fontSize * 0.5;

  for (let i = 0; i < legendItems.length; i++) {
    const [color, text] = legendItems[i];
    const y = baseY + i * spacing;
    ctx.fillStyle = color;
    ctx.fillRect(swatchX, y - swatchH / 2, swatchW, swatchH);

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `100 ${fontSize}px 'Public Sans', sans-serif`;
    ctx.fillStyle = textColor;
    ctx.fillText(text, textX, y);
  }
}

export function renderGauge(canvas, metric, palette, options = {}) {
  const { mode = "lopsided", scale = true } = options;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  // Clear
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, W, H);

  // Scale factor: fit content into canvas
  // Content extents in data coords relative to arc center:
  //   above: title at +1.50, needles/scale up to +1.15
  //   below: legend at -0.35, formula/benchmark down to -0.90
  const topExtent = 1.55;
  const bottomExtent = 0.95;
  const totalHeight = topExtent + bottomExtent;
  const totalWidth = 3.2; // xlim -1.6 to 1.6
  const pad = 30; // pixel padding

  const s = Math.min((W - 2 * pad) / totalWidth, (H - 2 * pad) / totalHeight);
  const cx = W / 2;
  const cy = pad + topExtent * s; // arc center positioned so title fits at top

  const outerR = 1.0 * s;
  const innerR = 0.6 * s;

  // Calculate gauge range
  const { gaugeMin, gaugeMax, minMethod, maxMethod } = calculateMinMax(metric, mode);

  // Key values
  const lq = metric.lower_quartile;
  const uq = metric.upper_quartile;
  const median = metric.median;
  const cyVal = metric.current_year;
  const pyVal = metric.prior_year;
  const unit = metric.unit;

  // Map to angles
  const angleLq = valueToAngle(lq, gaugeMin, gaugeMax);
  const angleUq = valueToAngle(uq, gaugeMin, gaugeMax);
  const angleMedian = valueToAngle(median, gaugeMin, gaugeMax);
  const angleCy = valueToAngle(cyVal, gaugeMin, gaugeMax);
  const anglePy = valueToAngle(pyVal, gaugeMin, gaugeMax);

  // Draw arc segments
  const isGradient = palette.lqr.length > 1;

  if (isGradient) {
    // Gradient mode: reverse color stops because angles decrease left-to-right
    drawGradientArc(ctx, cx, cy, outerR, innerR, angleLq, 180.0, [...palette.lqr].reverse());
    drawGradientArc(ctx, cx, cy, outerR, innerR, angleUq, angleLq, [...palette.iqr].reverse());
    drawGradientArc(ctx, cx, cy, outerR, innerR, 0.0, angleUq, [...palette.uqr].reverse());

    // White separator lines at boundaries
    for (const bAngle of [angleLq, angleUq]) {
      const rad = (bAngle * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx + innerR * Math.cos(rad), cy - innerR * Math.sin(rad));
      ctx.lineTo(cx + outerR * Math.cos(rad), cy - outerR * Math.sin(rad));
      ctx.strokeStyle = "white";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  } else {
    // Solid mode
    drawSolidWedge(ctx, cx, cy, outerR, innerR, angleLq, 180.0, palette.lqr[0], "white", 4);
    drawSolidWedge(ctx, cx, cy, outerR, innerR, angleUq, angleLq, palette.iqr[0], "white", 4);
    drawSolidWedge(ctx, cx, cy, outerR, innerR, 0.0, angleUq, palette.uqr[0], "white", 4);
  }

  // Median tick
  drawMedianTick(ctx, cx, cy, innerR, outerR, angleMedian);

  // Scale
  if (scale) {
    drawScale(ctx, cx, cy, outerR, gaugeMin, gaugeMax, unit, s);
  }

  // Needle label overlap avoidance
  const labelOffset = 0.10 * s;
  const labelR = outerR + 0.05 * s + labelOffset;
  const cyRad = (angleCy * Math.PI) / 180;
  const pyRad = (anglePy * Math.PI) / 180;
  const cyLabelX = labelR * Math.cos(cyRad);
  const cyLabelY = labelR * Math.sin(cyRad);
  const pyLabelX = labelR * Math.cos(pyRad);
  const pyLabelY = labelR * Math.sin(pyRad);
  const verticalGap = Math.abs(cyLabelY - pyLabelY);
  const horizontalGap = Math.abs(cyLabelX - pyLabelX);
  const minLabelGap = 0.12 * s;
  const minHorizontalProximity = 0.30 * s;

  let pyYNudge = 0;
  if (verticalGap < minLabelGap && horizontalGap < minHorizontalProximity) {
    if (pyLabelY > cyLabelY) {
      // PY is above CY in math coords (below in canvas) — nudge further up (negative in canvas Y)
      pyYNudge = -(minLabelGap - verticalGap);
    } else {
      pyYNudge = -(minLabelGap + (cyLabelY - pyLabelY));
    }
  }

  const needleInner = innerR - 0.05 * s;
  const needleOuter = outerR + 0.05 * s;
  const needleLabelR = outerR + 0.05 * s + labelOffset;
  const needleFontSize = Math.round(10 * (s / 120));

  const cyLabel = `${metric.current_year_label}: ${formatValue(cyVal, unit)}`;
  const pyLabel = `${metric.prior_year_label}: ${formatValue(pyVal, unit)}`;

  // Draw PY first (underneath), then CY on top
  drawNeedle(ctx, cx, cy, needleInner, needleOuter, anglePy, palette.needle_py, palette.needle_py_ridge, s);
  drawNeedleLabel(ctx, cx, cy, needleLabelR, anglePy, pyLabel, palette.needle_py, false, pyYNudge, needleFontSize);

  drawNeedle(ctx, cx, cy, needleInner, needleOuter, angleCy, palette.needle_cy, palette.needle_cy_ridge, s);
  drawNeedleLabel(ctx, cx, cy, needleLabelR, angleCy, cyLabel, palette.needle_cy, true, 0, needleFontSize);

  // Min/max labels with superscript method letters
  const midR = (innerR + outerR) / 2;
  const minMaxFontSize = Math.round(9 * (s / 120));
  const superFontSize = Math.round(6 * (s / 120));
  const minLabel = formatValue(Math.round(gaugeMin * 10) / 10, unit);
  const maxLabel = formatValue(Math.round(gaugeMax * 10) / 10, unit);
  const minMaxY = cy + 0.08 * s;

  // Min label (left)
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `100 ${minMaxFontSize}px 'Public Sans', sans-serif`;
  ctx.fillStyle = palette.text;
  const minTextWidth = ctx.measureText(minLabel).width;
  ctx.fillText(minLabel, cx - midR, minMaxY);
  // Superscript
  ctx.font = `100 ${superFontSize}px 'Public Sans', sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(minMethod, cx - midR + minTextWidth / 2 + 1, minMaxY - 2);

  // Max label (right)
  ctx.textAlign = "center";
  ctx.font = `100 ${minMaxFontSize}px 'Public Sans', sans-serif`;
  const maxTextWidth = ctx.measureText(maxLabel).width;
  ctx.fillText(maxLabel, cx + midR, minMaxY);
  ctx.font = `100 ${superFontSize}px 'Public Sans', sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(maxMethod, cx + midR + maxTextWidth / 2 + 1, minMaxY - 2);

  // Title
  const titleFontSize = Math.round(16 * (s / 120));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `100 ${titleFontSize}px 'Public Sans', sans-serif`;
  ctx.fillStyle = palette.text;
  ctx.fillText(metric.metric_name, cx, cy - outerR - 0.45 * s);

  // Legend
  const legendFontSize = Math.round(9 * (s / 120));
  let color25, color50, color75;
  if (isGradient) {
    color25 = palette.lqr[palette.lqr.length - 1];
    color50 = palette.iqr[Math.floor(palette.iqr.length / 2)];
    color75 = palette.iqr[palette.iqr.length - 1];
  } else {
    color25 = palette.lqr[0];
    color50 = palette.iqr[0];
    color75 = palette.uqr[0];
  }

  const legendY = cy + 0.35 * s;
  const legendItems = [
    [color25, `25th percentile: ${formatValue(lq, unit)}`],
    [color50, `50th percentile: ${formatValue(median, unit)}`],
    [color75, `75th percentile: ${formatValue(uq, unit)}`],
  ];
  drawLegend(ctx, cx, legendY, legendItems, palette.text, legendFontSize);

  // Formula
  const formulaFontSize = Math.round(8 * (s / 120));
  const formulaY = legendY + legendItems.length * legendFontSize * 1.5 + 0.05 * s;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `italic 100 ${formulaFontSize}px 'Public Sans', sans-serif`;
  ctx.fillStyle = "#C6C6C6";
  ctx.fillText(`Formula: ${metric.formula}`, cx, formulaY);

  // Benchmark source
  const benchY = formulaY + 0.10 * s;
  ctx.font = `100 ${formulaFontSize}px 'Public Sans', sans-serif`;
  ctx.fillStyle = "#C6C6C6";
  ctx.fillText(`Benchmarked against: ${metric.benchmarked_against}`, cx, benchY);
}
