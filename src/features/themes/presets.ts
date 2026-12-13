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

  t('calendar-light', 'Calendar', 'light', 'F3F3F1 FFFFFF EAE8E3 CBC5B9 181A1F 555464 A63108 FFFFFF F2B200 B4232C 15803D'),

  t('calendar-dark', 'Calendar Night', 'dark', '151412 211E1C 302823 51433B F5F0EB C8BDB5 FF9B72 10151B F0BE45 FF8A9B 63CF8E'),

  t('notebook', 'Notebook', 'light', 'F0F0EC FFFFFF E5EAF5 B7C1D7 111D35 444E67 2848C7 FFFFFF FFE566 C4302B 1E7F4F', { font: 'humanist', radius: 6 }),

  t('amethyst-haze', 'Amethyst Haze', 'light', 'EFEAF6 FDFCFF E3DBEF C0B1D1 22172F 51465F 155D5C FFFFFF FFD97A B3261E 2F7352', { radius: 10 }),

  t('catppuccin-latte', 'Catppuccin Latte', 'light', 'E9EBF2 FBFBFD E0E3ED B5BBD0 282A42 4B4E66 174D85 FFFFFF F2CD7C B30D33 2F7D1F', { radius: 10 }),

  t('minimalist', 'Minimalist', 'light', 'F1F2F4 FFFFFF E7E9EE BCC2CE 151820 515967 234DC8 FFFFFF FFD84D C4302B 1E7F4F', { cardGradients: pairs('2F5BEA 5B7FF0 1E7F4F 3FA373 B4541A D9822B 6B4FBB 8C74D6') }),

  t('cozy-paper', 'Vintage Paper', 'light', 'EEE7DB FCF9F3 E5DAC9 C6B799 241E17 544B3F 214E73 FFFFFF F6CF57 A93A2C 3F6E3A', { font: 'serif', radius: 6, cardGradients: pairs('7A5C3E A07D58 2E5E8C 4F7FAD 3F6E3A 5F8F58') }),

  t('matcha', 'Sage Garden', 'light', 'ECF1E8 FDFFF9 E0E9DA B5C4AC 1C271A 485744 553E88 FFFFFF E9D35B B03A2E 3E6B2F', { radius: 10, cardGradients: pairs('3E6B2F 6A9A55 7C8B3A A3B25C 2F6B5C 4E9483') }),

  t('ocean', 'Ocean Breeze', 'light', 'E7F1F5 F9FDFE D9E9F1 A8C2CE 11242E 3B5361 573885 FFFFFF FFD166 B8322A 17785A', { cardGradients: pairs('0B6E99 2A9BC4 155E75 2C8AA8 17785A 2FA382') }),

  t('pastel-bloom', 'Pastel Dreams', 'light', 'F6EAF0 FFFBFD EDDFE8 CEB5C4 2A1826 534150 125D63 FFFFFF FFE07A B3261E 2F7A55', { radius: 12, cardGradients: pairs('E79BB7 F2C1D1 9FB8E8 C5D4F3 A9D8C0 CBEADB F3C98B F8DFB6') }),

  t('sandstone', 'Sandstone', 'light', 'F0EBE1 FFFDF9 E9E0D3 C6B7A1 241D17 544C40 274C79 FFFFFF FFD24D B02A2A 3D6B39'),

  t('catppuccin', 'Catppuccin Mocha', 'dark', '161622 222333 303247 4F536D E8EDFC BDC4DD 9EDFD8 10151B F9E2AF F38BA8 A6E3A1', { radius: 10 }),

  t('midnight-bloom', 'Midnight Bloom', 'dark', '14111F 20192D 2E243C 4C3A61 F4EDF9 C8B7D9 FFC47C 10151B FFC857 FF8FA3 6FD8A5', { radius: 12, cardGradients: pairs('3B2A66 5B3F8C 5A2A55 7E3D6F 23425F 325F82') }),

  t('cosmic-night', 'Cosmic Night', 'dark', '0B1020 142039 202D4A 3D4D70 ECF1FF B5C1DE 88E2DD 10151B FFD166 FF8A8A 5FD4B0', { cardGradients: pairs('1E2E5C 2F4A8A 3A2760 553B87 14454F 1F6470') }),

  t('midnight-slate', 'Midnight Slate', 'dark', '121418 1D2128 2A303A 495565 F0F2F7 BBC4D2 FFC3A0 10151B F2C94C FF8A80 5CCB94', { cardGradients: pairs('2B3A67 3D5296 1F4D3A 2C6B51 5A3B1F 7D5530 46325E 614685') }),

  t('graphite', 'Graphite', 'dark', '171717 242424 343434 555555 F2F2F2 C4C4C4 9CBFFF 10151B EAC54F F28B82 81C995', { radius: 6 }),

  t('night-matcha', 'Night Matcha', 'dark', '121812 1E261C 2B3427 475742 EBF3E7 B9C8B2 FFCA87 10151B E3CF61 F08A7E 9BCB7E', { radius: 10 }),

  t('deep-ocean', 'Deep Ocean', 'dark', '0D1922 172836 233644 3D596C EDF6FA B6C9D6 FFD092 10151B FFD166 FF8F85 55D1A6'),

  t('retro-terminal', 'Retro Terminal', 'dark', '0C120C 162117 1E2D20 3A5940 D6F8DB A8D6AF E5E594 26260D E8E35A FF7B72 4BE36E', { font: 'mono', radius: 2 }),

  t('dusk', 'Dusk', 'dark', '191520 272032 342A42 524361 F6EDF8 CFBED7 F7B7CF 10151B F5D06F FF8F8F 7FD4A8', { radius: 12 }),

  t('high-contrast', 'High Contrast', 'dark', '0A0B10 12141B 1D202A 5E6374 F6F7FB D0D3DE FFE14D 14110A FFE14D FF8A80 7CF29C', { radius: 4 }),

  // Drawn scenes behind the page and on course cards.
  t('art-vaporwave', 'Vaporwave', 'dark', '14111F 20192D 2E243C 4C3A61 F4EDF9 C8B7D9 FFC47C 10151B FFC857 FF8FA3 6FD8A5', art('synth', '12062E 4A1A7A FF2E88 FFC94D')),
  t('art-aurora', 'Aurora', 'dark', '0D1922 172836 233644 3D596C EDF6FA B6C9D6 FFD092 10151B FFD166 FF8F85 55D1A6', art('mesh', '050B18 00E5A0 3B5BFF B14CFF')),
  t('art-dunes', 'Moonlit Dunes', 'dark', '191520 272032 342A42 524361 F6EDF8 CFBED7 F7B7CF 10151B F5D06F FF8F8F 7FD4A8', art('dunes', '1A0B2E B8336A FF8C61 FFE3A3')),
  t('art-topo', 'Night Survey', 'dark', '0D1922 172836 233644 3D596C EDF6FA B6C9D6 FFD092 10151B FFD166 FF8F85 55D1A6', art('topo', '07161B 0FA3A3 7CF5C8 FFD166')),
  t('art-cosmos', 'Cosmos', 'dark', '14111F 20192D 2E243C 4C3A61 F4EDF9 C8B7D9 FFC47C 10151B FFC857 FF8FA3 6FD8A5', art('cosmos', '05040F 5B2FD6 E0407B 7FE0FF')),
  t('art-city', 'Night City', 'dark', '14111F 20192D 2E243C 4C3A61 F4EDF9 C8B7D9 FFC47C 10151B FFC857 FF8FA3 6FD8A5', art('city', '0B0E2A 4B2A6B 4FE3FF FFD27A')),
  t('art-reef', 'Deep Reef', 'dark', '0D1922 172836 233644 3D596C EDF6FA B6C9D6 FFD092 10151B FFD166 FF8F85 55D1A6', art('reef', '03121F 0B6B8A 9FF5E8 FF6F7D')),
  t('art-bloom', 'Blossom Peak', 'light', 'F6EAF0 FFFBFD EDDFE8 CEB5C4 2A1826 534150 125D63 FFFFFF FFE07A B3261E 2F7A55', art('bloom', 'BFE3FF FFE1EC 6B6FA8 FF8FB4')),
  t('art-holo', 'Holographic', 'light', 'F3F3F1 FFFFFF EFF0F3 C3C8D1 151820 505763 2563EB FFFFFF F2B200 C4262E 15803D', art('mesh', 'F4F0FF FF9ECF 7FD8FF C3A8FF')),
  t('art-citrus', 'Citrus Melt', 'light', 'F6EAF0 FFFBFD EDDFE8 CEB5C4 2A1826 534150 125D63 FFFFFF FFE07A B3261E 2F7A55', art('mesh', 'FFF3D6 FF7A45 FFC233 FF5D8F')),

  // Pantone color grid. The ids all start with `pantone-`: the pickers group on that.
  t('pantone-cloud-dancer', 'Pantone Cloud Dancer', 'light',
    'EBE8E0 FCFAF5 E0DDD4 BFB7A8 211D18 4F473D 0F4C81 FFFFFF D9A441 A8282A 2F6B45',
    grid('0F4C81 8C8577 5F7A86 A9805A 4B5D52')),
  t('pantone-mocha', 'Pantone Mocha Mousse', 'light',
    'F1E6DD FDF9F5 E7D7CB C6AC9B 2D1D16 574338 19576B FFFFFF A47864 A32D25 46663A',
    grid('A47864 6E4B3A B98E77 8A6F5A 4E342A')),
  t('pantone-mocha-dark', 'Pantone Mocha Espresso', 'dark',
    '19110E 281D18 372922 5A463B F7EEE7 CEBAAF 92D9DB 10151B E3B98F FF9187 9CCB8A',
    grid('A47864 6E4B3A 8C6655 5C4436 3F2A21')),
  t('pantone-peach', 'Pantone Peach Fuzz', 'light',
    'FCEADF FFF9F5 F4DDD0 CEA991 2D1A14 604438 365182 FFFFFF FF6F61 9F1B32 2F6B45',
    grid('FFBE98 FF6F61 C2410C E8976F A8553C')),
  t('pantone-magenta', 'Pantone Viva Magenta', 'light',
    'F7EDF1 FFFCFE ECDFE7 CBAFBF 291823 594352 8A1943 FFFFFF E8A33D A8261C 1F7248',
    grid('BB2649 7A1733 D2557A 4A1C2C B5654A')),
  t('pantone-magenta-dark', 'Pantone Magenta Obsidian', 'dark',
    '1A1016 281B23 392832 604151 F9F0F5 D7B9C9 FFCB9D 10151B F2C14E FF9E86 7FD1A0',
    grid('BB2649 7A1733 93304E 4A1C2C 7A4436')),
  t('pantone-peri', 'Pantone Very Peri', 'light',
    'EAEBF7 FCFBFF E1E4F1 B4B9D3 25243C 494C69 423A8C FFFFFF E5B84B A8261C 2A6B4C',
    grid('6667AB 4A4B8A 8E7FC0 5A7BB5 8B5E9B')),
  t('pantone-peri-dark', 'Pantone Peri Twilight', 'dark',
    '111222 1E2037 2D2F48 4D5175 F0F1FC C3C5E2 BADF96 10151B F0C660 FF93A0 74D3A6',
    grid('6667AB 4A4B8A 62558F 3C5580 5E3F6B')),
  t('pantone-coral', 'Pantone Classic Blue', 'light',
    'E8F2F8 F9FDFF DCEAF3 ABC3D3 0F2336 3F5065 8F2F2B FFFFFF FF6F61 B02A20 176B52',
    grid('0F4C81 FF6F61 2E7DA8 D9845B 123A5E')),
  t('pantone-coral-dark', 'Pantone Living Coral', 'dark',
    '0A1625 14253A 20344E 3B5372 F0F5FF B9CBE3 FFAB99 10151B FF6F61 FF9FAE 5FD4B0',
    grid('0F4C81 C9544A 1F5F85 9C5A3C 123A5E')),
];

export const DEFAULT_LIGHT = BUILT_IN_THEMES.find((x) => x.id === 'notion-vivid')!;
export const DEFAULT_DARK = BUILT_IN_THEMES.find((x) => x.id === 'notion-night')!;

export function findTheme(id: string, custom: Theme[] = []): Theme | undefined {
  return custom.find((x) => x.id === id) ?? BUILT_IN_THEMES.find((x) => x.id === id);
}
