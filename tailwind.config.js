/** @type {import('tailwindcss').Config} */
import plugin from 'tailwindcss/plugin.js';

// Ledger theme, olive accent. Each scale has a light and a dark version; the dark one runs the other way (50 is
// darkest), so `bg-blue-600 text-white` is an olive button with light text in light mode and dark text in dark mode.
// The app's old Tailwind colour names point at these scales: slate/gray = neutral, blue/indigo/cyan/teal/sky/purple =
// olive accent, red/rose = danger, green/emerald = ok, yellow/amber/orange = warn, white = card surface.
// tests/contrast.test.ts checks the text and fill pairs the screens use against WCAG AA in both modes.
const S = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export const PALETTE = {
  light: {
    neutral: ['#F7F7F5', '#EFEFEC', '#E3E4E1', '#C9CBC7', '#636873', '#585D67', '#4A4F59', '#353941', '#23262C', '#16181D', '#0E0F12'],
    accent: ['#F5F5E4', '#EAE9C6', '#D9D79A', '#BDBB5C', '#8C8A1E', '#6B6A12', '#6B6A12', '#575610', '#45440D', '#34330B', '#1F1E06'],
    danger: ['#FCE9E6', '#F9D5CF', '#F2B1A7', '#E8877A', '#C8402F', '#B42318', '#B42318', '#96190F', '#7A150D', '#5E110B', '#3A0A06'],
    ok: ['#E8F4E9', '#D1EAD3', '#A7D6AB', '#72BC78', '#3D8F44', '#2E7D32', '#2E7D32', '#23652A', '#1C5021', '#153D19', '#0B220E'],
    warn: ['#FDF5E2', '#FAE9C0', '#F4D488', '#EABA4D', '#B8780A', '#9A5B00', '#8A5200', '#734405', '#5E3807', '#482B07', '#2B1903'],
    surface: '#FFFFFF',
  },
  dark: {
    neutral: ['#111317', '#1E2127', '#2A2E35', '#3A3F47', '#959BA6', '#A0A5AF', '#A9AEB8', '#C4C8CF', '#DADCE0', '#ECEDEF', '#F6F6F7'],
    accent: ['#202008', '#2B2A0C', '#3D3C10', '#5A5915', '#A8A61C', '#CBC922', '#CBC922', '#D8D650', '#E3E27E', '#EEEDB0', '#F7F6D9'],
    danger: ['#401C18', '#4E221D', '#6A2E27', '#8F3E33', '#F07A6A', '#FF8A7A', '#FF8A7A', '#FFA396', '#FFC0B6', '#FFDCD6', '#FFEEEB'],
    ok: ['#14261A', '#1A3322', '#22472D', '#2F6A3E', '#4FB466', '#59C25F', '#59C25F', '#7AD07F', '#A0DFA3', '#C7EEC9', '#E4F7E5'],
    warn: ['#2E2208', '#3B2C0B', '#553F0F', '#7A5A14', '#E0A52A', '#F2B84A', '#F2B84A', '#F6C970', '#F9DA9A', '#FCEBC6', '#FEF6E4'],
    surface: '#181B20',
  },
};

const ALIASES = {
  neutral: ['slate', 'gray', 'zinc', 'neutral', 'stone'],
  accent: ['blue', 'indigo', 'cyan', 'teal', 'sky', 'purple', 'violet', 'accent'],
  danger: ['red', 'rose', 'pink', 'danger'],
  ok: ['green', 'emerald', 'lime', 'ok'],
  warn: ['yellow', 'amber', 'orange', 'warn'],
};

const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(' ');
const rgb = name => `rgb(var(--${name}) / <alpha-value>)`;
const vars = mode => {
  const out = { '--surface': channels(PALETTE[mode].surface) };
  for (const scale of Object.keys(ALIASES)) PALETTE[mode][scale].forEach((hex, i) => (out[`--${scale}-${S[i]}`] = channels(hex)));
  return out;
};

const colors = { transparent: 'transparent', current: 'currentColor', inherit: 'inherit', black: '#000', white: rgb('surface'), snow: '#fff' };
for (const [scale, names] of Object.entries(ALIASES)) {
  const shades = Object.fromEntries(S.map(s => [s, rgb(`${scale}-${s}`)]));
  for (const n of names) colors[n] = shades;
}

export default {
  content: ['./index.html', './App.tsx', './components/**/*.tsx'],
  darkMode: 'class',
  theme: {
    colors,
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans Variable"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [
    // .light forces the light values inside a dark page (for scenes drawn on a fixed dark backdrop).
    plugin(({ addBase }) => addBase({ ':root, .light': vars('light'), '.dark': vars('dark'), '.dark .light': vars('light') })),
  ],
};
