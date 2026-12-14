export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  highlight: string;
  danger: string;
  success: string;
}

export interface ThemeBackground {
  /** https: URL or a key into local image storage (`img:<id>`). */
  src: string;
  /** 0–200 (%), 100 = unchanged */
  brightness: number;
  /** 0–24 (px) */
  blur: number;
  /** 0–90 (%) opacity of a bg-colored veil over the image */
  dim: number;
}

/** Generated artwork: a drawn scene in four colors. */
export interface ThemeArt {
  kind: 'mesh' | 'synth' | 'dunes' | 'topo' | 'cosmos' | 'city' | 'reef' | 'bloom' | 'waves' | 'peaks' | 'confetti';
  colors: string[];
}

export interface Theme {
  art?: ThemeArt;
  id: string;
  name: string;
  mode: ThemeMode;
  colors: ThemeColors;
  /** Key into FONT_STACKS, or a validated custom family name. */
  font: string;
  radius: number;
  background?: ThemeBackground;
  /** Gradients cycled across course cards. CSS-safe two-stop pairs. */
  cardGradients?: [string, string][];
  builtIn?: boolean;
}
