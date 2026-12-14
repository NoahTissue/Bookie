import { mix } from './contrast';
import type { Theme, ThemeArt, ThemeColors, ThemeMode } from './types';

const KEYS: (keyof ThemeColors)[] = ['bg', 'surface', 'surface2', 'border', 'text', 'muted', 'accent', 'accentText', 'highlight', 'danger', 'success'];

/** Card gradients from a flat list of hex colors, two per gradient. */
function pairs(list: string): [string, string][] {
  const hex = list.split(' ');
  return Array.from({ length: hex.length / 2 }, (_, i) => [`#${hex[2 * i]}`, `#${hex[2 * i + 1]}`]);
}

/** A Pantone color grid: five card colors, each shading slightly darker. */
function grid(list: string): { cardGradients: [string, string][] } {
  return { cardGradients: list.split(' ').map((c) => [`#${c}`, mix(`#${c}`, '#000000', 0.22)]) };
}

/** Artwork plus matching two-tone swatches and card colors. */
function art(kind: ThemeArt['kind'], list: string): Partial<Theme> {
  const colors = list.split(' ').map((c) => `#${c}`);
  return { art: { kind, colors }, cardGradients: colors.map((c, i) => [c, colors[(i + 1) % colors.length]!]) };
}

/** `palette` lists the colors in KEYS order, without the `#`. */
function t(
  id: string,
  name: string,
  mode: ThemeMode,
  palette: string,
  extra: Partial<Theme> = {},
): Theme {
  const hex = palette.split(' ');
  const colors = Object.fromEntries(KEYS.map((k, i) => [k, `#${hex[i]}`])) as unknown as ThemeColors;
  return { id, name, mode, colors, font: 'system', radius: 8, builtIn: true, ...extra };
}

// Every palette here is checked for WCAG AA in tests/themes.test.ts.
export const BUILT_IN_THEMES: Theme[] = [
  // Defaults from DESIGN.md. The ids predate the names and are kept: settings store them.
  t('notion-vivid', 'Paper', 'light', 'F3F3F1 FFFFFF EFF0F3 C3C8D1 151820 505763 2563EB FFFFFF F2B200 C4262E 15803D'),

  t('notion-night', 'Charcoal', 'dark', '151412 211F1D 2C2925 4B4540 F5F2EE C2BCB3 72A4FF 0C1526 F0BE45 FF8A84 63CF8E'),

  // Light solids.
  t('mint-soda', 'Mint Soda', 'light', 'E6F4EE FFFFFF D9EEE5 A6CDBD 0E2A20 3A5A4E 0B6E52 FFFFFF F2B200 B3261E 1E7F4F', { radius: 12, cardGradients: pairs('0B6E52 2FA37E 2E7DA8 5BB0D6 7A5AC8 A08BE0') }),

  t('butter', 'Butter', 'light', 'FBF3D6 FFFDF5 F3E7BF D8C485 2A2310 5C5030 9A3412 FFFFFF D99A00 A61B1B 3D6B39', { radius: 12, cardGradients: pairs('C2410C E8743B B7791F DDA53F 3D6B39 64915E') }),

  t('bubblegum', 'Bubblegum', 'light', 'FCEEF5 FFFFFF F6DFEB DDB0C6 2B1020 5E3A4E B0124F FFFFFF F5B700 B42318 1F7A4D', { radius: 14, cardGradients: pairs('E0457B F28AAE 8B5CF6 B49BFA 0EA5A4 4CC9C0') }),

  t('amethyst-haze', 'Amethyst Haze', 'light', 'EFEAF6 FDFCFF E3DBEF C0B1D1 22172F 51465F 155D5C FFFFFF FFD97A B3261E 2F7352', { radius: 10 }),

  t('catppuccin-latte', 'Catppuccin Latte', 'light', 'E9EBF2 FBFBFD E0E3ED B5BBD0 282A42 4B4E66 174D85 FFFFFF F2CD7C B30D33 2F7D1F', { radius: 10 }),

  t('cozy-paper', 'Vintage Paper', 'light', 'EEE7DB FCF9F3 E5DAC9 C6B799 241E17 544B3F 214E73 FFFFFF F6CF57 A93A2C 3F6E3A', { font: 'serif', radius: 6, cardGradients: pairs('7A5C3E A07D58 2E5E8C 4F7FAD 3F6E3A 5F8F58') }),

  t('matcha', 'Sage Garden', 'light', 'ECF1E8 FDFFF9 E0E9DA B5C4AC 1C271A 485744 553E88 FFFFFF E9D35B B03A2E 3E6B2F', { radius: 10, cardGradients: pairs('3E6B2F 6A9A55 7C8B3A A3B25C 2F6B5C 4E9483') }),

  t('ocean', 'Ocean Breeze', 'light', 'E7F1F5 F9FDFE D9E9F1 A8C2CE 11242E 3B5361 573885 FFFFFF FFD166 B8322A 17785A', { cardGradients: pairs('0B6E99 2A9BC4 155E75 2C8AA8 17785A 2FA382') }),

  t('pastel-bloom', 'Pastel Dreams', 'light', 'F6EAF0 FFFBFD EDDFE8 CEB5C4 2A1826 534150 125D63 FFFFFF FFE07A B3261E 2F7A55', { radius: 12, cardGradients: pairs('E79BB7 F2C1D1 9FB8E8 C5D4F3 A9D8C0 CBEADB F3C98B F8DFB6') }),

  t('catppuccin', 'Catppuccin Mocha', 'dark', '161622 222333 303247 4F536D E8EDFC BDC4DD 9EDFD8 10151B F9E2AF F38BA8 A6E3A1', { radius: 10 }),

  t('blackout', 'Blackout', 'dark', '0A0A0B 151517 1F1F22 3A3A40 F2F2F3 B9B9C0 7DD3FC 06121A FACC15 FF8A80 6EE7A0', { radius: 10, cardGradients: pairs('1F2937 374151 0C4A6E 0369A1 3B0764 6B21A8') }),

  t('polar-night', 'Polar Night', 'dark', '242933 2E3440 3B4252 56607A ECEFF4 C3CAD8 88C0D0 0F1A20 EBCB8B F2A0A8 A3BE8C', { radius: 8, cardGradients: pairs('3B4C66 5E81AC 4C6A5E 6F9A7E 6B4F6E 9C7AA0') }),

  t('ember', 'Ember', 'dark', '17110F 231A17 30241F 54423A F8EDE7 D3C0B6 FF9F5A 1A0E06 FFC857 FF8F8F 7FD4A8', { radius: 10, cardGradients: pairs('7C2D12 C2410C 78350F B45309 4C1D95 7C3AED') }),

  t('neon-tokyo', 'Neon Tokyo', 'dark', '0F0B1E 1A1530 251E42 463A70 F2EEFF C3B9E6 FF6AB0 1A0612 3DF5E0 FF9A9A 5CF0A8', { radius: 12, cardGradients: pairs('3B0A57 7A1FA2 0E3B5C 0A6E8A 5A0F3C A3136A') }),

  t('midnight-bloom', 'Midnight Bloom', 'dark', '14111F 20192D 2E243C 4C3A61 F4EDF9 C8B7D9 FFC47C 10151B FFC857 FF8FA3 6FD8A5', { radius: 12, cardGradients: pairs('3B2A66 5B3F8C 5A2A55 7E3D6F 23425F 325F82') }),

  t('cosmic-night', 'Cosmic Night', 'dark', '0B1020 142039 202D4A 3D4D70 ECF1FF B5C1DE 88E2DD 10151B FFD166 FF8A8A 5FD4B0', { cardGradients: pairs('1E2E5C 2F4A8A 3A2760 553B87 14454F 1F6470') }),

  t('graphite', 'Graphite', 'dark', '171717 242424 343434 555555 F2F2F2 C4C4C4 9CBFFF 10151B EAC54F F28B82 81C995', { radius: 6 }),

  t('night-matcha', 'Night Matcha', 'dark', '121812 1E261C 2B3427 475742 EBF3E7 B9C8B2 FFCA87 10151B E3CF61 F08A7E 9BCB7E', { radius: 10 }),

  t('deep-ocean', 'Deep Ocean', 'dark', '0D1922 172836 233644 3D596C EDF6FA B6C9D6 FFD092 10151B FFD166 FF8F85 55D1A6'),

  t('retro-terminal', 'Retro Terminal', 'dark', '0C120C 162117 1E2D20 3A5940 D6F8DB A8D6AF E5E594 26260D E8E35A FF7B72 4BE36E', { font: 'mono', radius: 2 }),

  t('high-contrast', 'High Contrast', 'dark', '0A0B10 12141B 1D202A 5E6374 F6F7FB D0D3DE FFE14D 14110A FFE14D FF8A80 7CF29C', { radius: 4 }),

  // Drawn scenes behind the page and on course cards.
  t('art-vaporwave', 'Vaporwave', 'dark', '14111F 20192D 2E243C 4C3A61 F4EDF9 C8B7D9 FFC47C 10151B FFC857 FF8FA3 6FD8A5', art('synth', '12062E 4A1A7A FF2E88 FFC94D')),
  t('art-aurora', 'Aurora', 'dark', '0D1922 172836 233644 3D596C EDF6FA B6C9D6 FFD092 10151B FFD166 FF8F85 55D1A6', art('mesh', '050B18 00E5A0 3B5BFF B14CFF')),
  t('art-blue-hour', 'Blue Hour', 'dark', '0C1226 151F38 202D4A 3D5274 EDF3FF BBCBE7 A1CBFF 0B172E FFD580 FF96A6 76DFBA', art('mesh', '080D26 324DCD 72AFE8 5637B1')),
  t('art-afterglow', 'Afterglow', 'dark', '1B101A 281B28 382639 5C4057 F8EDF4 DDC1D2 FFAD87 24121E FFCB72 FF94A7 7CDCB1', art('mesh', '1A0919 B12F58 E87A40 7132A8')),
  t('art-dunes', 'Moonlit Dunes', 'dark', '191520 272032 342A42 524361 F6EDF8 CFBED7 F7B7CF 10151B F5D06F FF8F8F 7FD4A8', art('dunes', '1A0B2E B8336A FF8C61 FFE3A3')),
  t('art-topo', 'Night Survey', 'dark', '0D1922 172836 233644 3D596C EDF6FA B6C9D6 FFD092 10151B FFD166 FF8F85 55D1A6', art('topo', '07161B 0FA3A3 7CF5C8 FFD166')),
  t('art-firstdark', 'First Dark', 'dark', '151222 211B30 302641 514464 F4EEF8 CFC0DD FFBCA5 221525 FFD28E FF9BA8 7CDDB0', art('peaks', '100C22 A45168 47335F 141224')),
  t('art-confetti-dark', 'Midnight Confetti', 'dark', '151229 201B34 2D2546 514567 F5F0FC CDC3E4 89E9D9 101D23 FFC765 FF97A9 76D8A9', art('confetti', '151229 FF76A5 60DFD7 FFC765')),
  t('art-holo', 'Holographic', 'light', 'F3F3F1 FFFFFF EFF0F3 C3C8D1 151820 505763 2563EB FFFFFF F2B200 C4262E 15803D', art('mesh', 'F4F0FF FF9ECF 7FD8FF C3A8FF')),
  t('art-citrus', 'Citrus Melt', 'light', 'F6EAF0 FFFBFD EDDFE8 CEB5C4 2A1826 534150 125D63 FFFFFF FFE07A B3261E 2F7A55', art('mesh', 'FFF3D6 FF7A45 FFC233 FF5D8F')),
  t('art-seaglass', 'Sea Glass', 'light', 'EAF3F5 FFFFFF DCEBEF A6C4CC 0E2530 3B5560 0A6377 FFFFFF F2B200 B3261E 1E7F4F', art('waves', 'DFF1F1 1C6E8C 7CC6CF FFFFFF')),
  t('art-firstlight', 'First Light', 'light', 'F5EEF4 FFFFFF EBE1EC C7B6CB 231A2E 524560 5B3FA8 FFFFFF F2B200 B3261E 2F7352', art('peaks', 'FFD9C2 FFF1D6 B7A6D6 4B3F72')),
  t('art-confetti', 'Confetti', 'light', 'FBF6EF FFFFFF F2EADF D2C3AE 1F1A14 4F463B 3346C9 FFFFFF F2B200 B3261E 2F7352', art('confetti', 'FFF8EE FF5D8F 2EC4B6 FFB627')),

  // Pantone color grid. The ids all start with `pantone-`: the pickers group on that.
  t('pantone-mocha', 'Pantone Mocha Mousse', 'light',
    'F1E6DD FDF9F5 E7D7CB C6AC9B 2D1D16 574338 19576B FFFFFF A47864 A32D25 46663A',
    grid('A47864 6E4B3A B98E77 8A6F5A 4E342A')),
  t('pantone-peach', 'Pantone Peach Fuzz', 'light',
    'FCEADF FFF9F5 F4DDD0 CEA991 2D1A14 604438 365182 FFFFFF FF6F61 9F1B32 2F6B45',
    grid('FFBE98 FF6F61 C2410C E8976F A8553C')),
  t('pantone-magenta', 'Pantone Viva Magenta', 'light',
    'F7EDF1 FFFCFE ECDFE7 CBAFBF 291823 594352 8A1943 FFFFFF E8A33D A8261C 1F7248',
    grid('BB2649 7A1733 D2557A 4A1C2C B5654A')),
  t('pantone-peri', 'Pantone Very Peri', 'light',
    'EAEBF7 FCFBFF E1E4F1 B4B9D3 25243C 494C69 423A8C FFFFFF E5B84B A8261C 2A6B4C',
    grid('6667AB 4A4B8A 8E7FC0 5A7BB5 8B5E9B')),
  t('pantone-peri-dark', 'Pantone Peri Twilight', 'dark',
    '111222 1E2037 2D2F48 4D5175 F0F1FC C3C5E2 BADF96 10151B F0C660 FF93A0 74D3A6',
    grid('6667AB 4A4B8A 62558F 3C5580 5E3F6B')),
  t('pantone-coral-dark', 'Pantone Living Coral', 'dark',
    '0A1625 14253A 20344E 3B5372 F0F5FF B9CBE3 FFAB99 10151B FF6F61 FF9FAE 5FD4B0',
    grid('0F4C81 C9544A 1F5F85 9C5A3C 123A5E')),
];

export const DEFAULT_LIGHT = BUILT_IN_THEMES.find((x) => x.id === 'notion-vivid')!;
export const DEFAULT_DARK = BUILT_IN_THEMES.find((x) => x.id === 'notion-night')!;

/** Built-ins that were folded into a close sibling. Saved settings keep working. */
const RETIRED: Record<string, string> = {
  'calendar-light': 'notion-vivid', notebook: 'notion-vivid', minimalist: 'notion-vivid', sandstone: 'cozy-paper',
  'pantone-cloud-dancer': 'cozy-paper', 'pantone-coral': 'ocean', 'calendar-dark': 'notion-night', 'midnight-slate': 'graphite',
  dusk: 'midnight-bloom', 'pantone-mocha-dark': 'ember', 'pantone-magenta-dark': 'midnight-bloom',
  'art-bloom': 'pastel-bloom', 'art-city': 'neon-tokyo', 'art-reef': 'deep-ocean', 'art-cosmos': 'cosmic-night',
};

export function findTheme(id: string, custom: Theme[] = []): Theme | undefined {
  const own = custom.find((x) => x.id === id);
  if (own) return own;
  const builtIn = RETIRED[id] ?? id;
  return BUILT_IN_THEMES.find((x) => x.id === builtIn);
}
