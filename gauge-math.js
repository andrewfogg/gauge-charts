// Pure math functions for gauge chart calculations

export function valueToAngle(value, gaugeMin, gaugeMax) {
  if (gaugeMax === gaugeMin) return 90.0;
  let fraction = (value - gaugeMin) / (gaugeMax - gaugeMin);
  fraction = Math.max(0.0, Math.min(1.0, fraction));
  return 180.0 - fraction * 180.0;
}

export function niceNumberCeil(value) {
  if (value <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  let nice;
  if (normalized <= 1.0) nice = 1.0;
  else if (normalized <= 2.0) nice = 2.0;
  else if (normalized <= 5.0) nice = 5.0;
  else nice = 10.0;
  return nice * magnitude;
}

export function niceStep(span) {
  if (span <= 0) return 1;
  const raw = span / 5;
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.abs(raw))));
  const normalized = raw / magnitude;
  let nice;
  if (normalized <= 1.0) nice = 1.0;
  else if (normalized <= 2.0) nice = 2.0;
  else if (normalized <= 5.0) nice = 5.0;
  else nice = 10.0;
  return nice * magnitude;
}

export function roundToNice(gaugeMin, gaugeMax) {
  const span = gaugeMax - gaugeMin;
  if (span <= 0) return [gaugeMin, gaugeMax];

  const centre = (gaugeMin + gaugeMax) / 2;
  const step = niceNumberCeil(span / 10);

  let niceCentre;
  if (Math.abs(centre) <= span * 0.25) {
    niceCentre = 0;
  } else {
    niceCentre = Math.round(centre / step) * step;
  }

  const leftSteps = Math.ceil(Math.abs(niceCentre - gaugeMin) / step);
  const rightSteps = Math.ceil(Math.abs(gaugeMax - niceCentre) / step);
  const n = Math.max(leftSteps, rightSteps);

  return [niceCentre - n * step, niceCentre + n * step];
}

export function calculateMinMax(metric, mode = "lopsided") {
  const lq = metric.lower_quartile;
  const uq = metric.upper_quartile;
  const cy = metric.current_year;
  const py = metric.prior_year;
  const iqrSpan = uq - lq;

  // Method A: IQR-extrapolated
  let gaugeMin = lq - iqrSpan / 2;
  let gaugeMax = uq + iqrSpan / 2;
  let minMethod = "a";
  let maxMethod = "a";

  const extremeValue = Math.min(cy, py);
  const highValue = Math.max(cy, py);

  if (mode === "lopsided") {
    // Method B: Outlier-adjusted
    if (extremeValue < gaugeMin) {
      gaugeMin = extremeValue - (lq - extremeValue) / 4;
      minMethod = "b";
    }
    if (highValue > gaugeMax) {
      gaugeMax = highValue + (highValue - uq) / 4;
      maxMethod = "b";
    }
  } else if (mode === "capped") {
    const capMin = lq - iqrSpan;
    const capMax = uq + iqrSpan;
    gaugeMin = Math.min(gaugeMin, capMin);
    gaugeMax = Math.max(gaugeMax, capMax);
  }

  // Method C: Natural bounds
  if (metric.natural_min != null && gaugeMin < metric.natural_min) {
    gaugeMin = metric.natural_min;
    minMethod = "c";
  }
  if (metric.natural_max != null && gaugeMax > metric.natural_max) {
    gaugeMax = metric.natural_max;
    maxMethod = "c";
  }

  // Round to nice numbers
  [gaugeMin, gaugeMax] = roundToNice(gaugeMin, gaugeMax);

  // Re-apply natural bounds after rounding
  if (metric.natural_min != null && gaugeMin < metric.natural_min) {
    gaugeMin = metric.natural_min;
    minMethod = "c";
  }
  if (metric.natural_max != null && gaugeMax > metric.natural_max) {
    gaugeMax = metric.natural_max;
    maxMethod = "c";
  }

  return { gaugeMin, gaugeMax, minMethod, maxMethod };
}

export function formatValue(value, unit) {
  const formatted = value === Math.floor(value) ? String(Math.floor(value)) : String(value);
  return formatted + unit;
}
