import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { BUILTIN_MATCHES, LMS_SURFACES } from './src/core/matches';
import { buildNonCanvasStylesheet } from './src/features/themes/css';

export default defineConfig({
  srcDir: 'src',
  outDir: 'dist',
  outDirTemplate: '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}',
  zip: { zipSources: false },
  hooks: {
    'build:publicAssets': (_wxt, files) => {
      files.push({ relativeDest: LMS_SURFACES, contents: buildNonCanvasStylesheet() });
    },
  },
  vite: () => ({
    // Preact (JSX) and Tailwind only affect extension pages: the content script imports
    // no .tsx file and no stylesheet that pulls in Tailwind.
    plugins: [preact({ devToolsEnabled: false, prefreshEnabled: false }), tailwindcss()],
    build: { target: 'chrome116', cssMinify: true, sourcemap: false },
  }),
  manifest: {
    name: 'Bookie for Canvas: Themes, Search & Grades',
    short_name: 'Bookie',
    description:
      'Makes Canvas look better and work faster: themes, grades, to-dos, search, previews and what’s new in your classes.',
    minimum_chrome_version: '116',
    // activeTab: lets the popup offer "Use Bookie on this site" for the tab you clicked on.
    permissions: ['storage', 'alarms', 'scripting', 'activeTab'],
    optional_permissions: ['notifications'],
    host_permissions: BUILTIN_MATCHES,
    content_scripts: [{
      matches: ['https://*.instructure.com/calendar*'],
      css: ['canvas-calendar.css'],
      run_at: 'document_start',
    }, {
      matches: BUILTIN_MATCHES.filter((match) => !match.includes('instructure.com')),
      css: [LMS_SURFACES],
      run_at: 'document_start',
    }],
    // Declared optional so the Custom Domain Manager can ask for exactly one origin at a time.
    optional_host_permissions: ['https://*/*'],
    content_security_policy: {
      extension_pages:
        "script-src 'self'; object-src 'none'; base-uri 'none'; " +
        "img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; " +
        "connect-src 'self'; " +
        'frame-src https://open.spotify.com https://www.youtube-nocookie.com https://embed.music.apple.com;',
    },
    action: {
      default_title: 'Bookie',
      default_icon: { 16: 'icon/16.png', 32: 'icon/32.png' },
    },
    web_accessible_resources: [{
      resources: ['wordmark.png', 'parkinsans-bookie.woff2'],
      matches: ['https://*/*'],
      use_dynamic_url: true,
    }],
    commands: {
      _execute_action: { suggested_key: { default: 'Alt+B' }, description: 'Open Bookie' },
    },
  },
});
