// Colour palette data and utilities

const BRAND_REFERENCE = {
  day_cyan: "#00E5FD",
  day_blue: "#00A5FF",
  day_purple: "#9769FF",
  night_teal: "#00809C",
  night_blue: "#0043C4",
  night_indigo: "#2621BA",
  night_purple: "#4C00B1",
};

const PALETTES = {
  default: {
    lqr: ["day_cyan", "day_blue"],
    iqr: ["day_blue", "night_blue", "night_indigo"],
    uqr: ["night_indigo", "night_purple"],
    needle_cy: "#7038B2",
    needle_py: "#666666",
    background: "#FFFFFF",
    text: "#333333",
  },
  twilight: {
    lqr: ["day_cyan", "day_blue"],
    iqr: ["day_blue", "night_blue", "night_indigo"],
    uqr: ["night_indigo", "night_purple"],
  },
  frost: {
    lqr: ["day_cyan", "night_teal"],
    iqr: ["night_teal", "night_blue", "night_indigo"],
    uqr: ["night_indigo", "night_purple"],
  },
  vivid: {
    lqr: ["day_cyan", "day_blue"],
    iqr: ["day_blue", "day_purple", "night_indigo"],
    uqr: ["night_indigo", "night_purple"],
  },
  day: {
    lqr: ["day_cyan"],
    iqr: ["day_blue"],
    uqr: ["day_purple"],
  },
  night: {
    lqr: ["night_teal"],
    iqr: ["night_blue"],
    uqr: ["night_purple"],
  },
  blue: {
    lqr: ["day_cyan"],
    iqr: ["day_blue"],
    uqr: ["night_blue"],
  },
  purple: {
    lqr: ["day_purple"],
    iqr: ["night_indigo"],
    uqr: ["night_purple"],
  },
};

export function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [
    parseInt(h.substring(0, 2), 16) / 255,
    parseInt(h.substring(2, 4), 16) / 255,
    parseInt(h.substring(4, 6), 16) / 255,
  ];
}

export function rgbToHex(r, g, b) {
  const to255 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  return (
    "#" +
    [r, g, b]
      .map((v) =>
        to255(v)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
      .toUpperCase()
  );
}

export function lerpColor(hex1, hex2, t) {
  const [r1, g1, b1] = hexToRgb(hex1);
  const [r2, g2, b2] = hexToRgb(hex2);
  return [r1 + t * (r2 - r1), g1 + t * (g2 - g1), b1 + t * (b2 - b1)];
}

export function paletteNames() {
  return Object.keys(PALETTES);
}

export function resolvePalette(paletteName) {
  const base = PALETTES[paletteName] || PALETTES.default;
  const defaults = PALETTES.default;
  const merged = { ...defaults, ...base };

  // Resolve brand reference names to hex values
  for (const key of Object.keys(merged)) {
    const value = merged[key];
    if (typeof value === "string" && BRAND_REFERENCE[value]) {
      merged[key] = BRAND_REFERENCE[value];
    } else if (Array.isArray(value)) {
      merged[key] = value.map((v) =>
        typeof v === "string" && BRAND_REFERENCE[v] ? BRAND_REFERENCE[v] : v
      );
    }
  }

  // Validate zones
  for (const zone of ["lqr", "iqr", "uqr"]) {
    if (!Array.isArray(merged[zone])) {
      throw new Error(`Palette '${paletteName}': ${zone} must be an array`);
    }
  }
  const lengths = [merged.lqr.length, merged.iqr.length, merged.uqr.length];
  const allSolid = lengths.every((n) => n === 1);
  const allGradient = lengths.every((n) => n > 1);
  if (!allSolid && !allGradient) {
    throw new Error(
      `Palette '${paletteName}': cannot mix solid and gradient zones`
    );
  }

  // Validate gradient boundary continuity
  if (allGradient) {
    if (merged.lqr[merged.lqr.length - 1] !== merged.iqr[0]) {
      throw new Error("Gradient discontinuity at LQR-IQR boundary");
    }
    if (merged.iqr[merged.iqr.length - 1] !== merged.uqr[0]) {
      throw new Error("Gradient discontinuity at IQR-UQR boundary");
    }
  }

  // Auto-compute ridge colours: 50% lerp to white
  for (const needleKey of ["needle_cy", "needle_py"]) {
    const ridgeKey = `${needleKey}_ridge`;
    if (merged[needleKey] && !merged[ridgeKey]) {
      const [r, g, b] = hexToRgb(merged[needleKey]);
      merged[ridgeKey] = rgbToHex((r + 1) / 2, (g + 1) / 2, (b + 1) / 2);
    }
  }

  return merged;
}
