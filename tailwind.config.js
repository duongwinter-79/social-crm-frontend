const path = require("node:path");
const plugin = require("tailwindcss/plugin");

/**
 * Runtime templates (see docs/UI_TEMPLATES.md) re-skin the app by setting CSS
 * variables, so every palette the components use resolves through
 * `--crm-<palette>-<shade>` instead of a baked-in hex. The defaults below are
 * the Sao Mai V12.16 design system: brand blue, cool navy greys, and muted
 * status colours. Variables hold "r g b" triplets so opacity modifiers such as
 * `bg-indigo-50/70` keep working.
 */
const THEMED_PALETTES = ["slate", "indigo", "blue", "emerald", "green", "amber", "yellow", "rose", "red"];
const SHADES = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];

// One scale per colour family, light to dark, in SHADES order.
const BRAND = ["#edf6fc", "#dceef9", "#b5d8ee", "#7fbce0", "#3f9bcc", "#087db6", "#095b8c", "#07466d", "#063a5b", "#052f4a", "#031f32"];
const NEUTRAL = ["#f4f7fb", "#eaf0f6", "#d3dfea", "#b3c5d5", "#64798d", "#50677c", "#445f75", "#2f4a62", "#1f3a52", "#162d43", "#12233a"];
const SUCCESS = ["#e5f4e9", "#d0ebd8", "#a6d9b5", "#73c18a", "#34a060", "#188044", "#167339", "#145f35", "#104c2b", "#0c3b21", "#062515"];
const WARNING = ["#fff6e6", "#ffebc7", "#f3d29a", "#e3b262", "#c9862b", "#ab6209", "#945407", "#794808", "#623a07", "#4d2e07", "#2e1b04"];
const DANGER = ["#fdeef0", "#fbdde2", "#f1bcc4", "#e2909b", "#cb5362", "#ab2e3b", "#9a2635", "#881f2e", "#6f1a27", "#58161f", "#340b12"];
const PALETTE_SCALES = {
  slate: NEUTRAL,
  indigo: BRAND,
  blue: BRAND,
  emerald: SUCCESS,
  green: SUCCESS,
  amber: WARNING,
  yellow: WARNING,
  rose: DANGER,
  red: DANGER
};

function hexToTriplet(hex) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16)).join(" ");
}

const themedColors = Object.fromEntries(
  THEMED_PALETTES.map((palette) => [
    palette,
    Object.fromEntries(SHADES.map((shade) => [shade, `rgb(var(--crm-${palette}-${shade}) / <alpha-value>)`]))
  ])
);

const defaultColorVariables = Object.fromEntries(
  THEMED_PALETTES.flatMap((palette) =>
    SHADES.map((shade, index) => [`--crm-${palette}-${shade}`, hexToTriplet(PALETTE_SCALES[palette][index])])
  )
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    path.join(__dirname, "apps/**/*.{ts,tsx,html}"),
    path.join(__dirname, "packages/**/*.{ts,tsx}")
  ],
  theme: {
    extend: {
      colors: themedColors,
      // 6 / 8 / 10 / 14px: controls, cards and dialogs stay crisp rather than pill-shaped.
      borderRadius: { lg: "6px", xl: "8px", "2xl": "10px", "3xl": "14px" },
      boxShadow: {
        card: "0 1px 2px rgb(var(--crm-slate-900) / 0.04)",
        control: "0 2px 3px rgb(var(--crm-indigo-600) / 0.13)"
      }
    }
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({ ":root": defaultColorVariables });
    })
  ]
};
