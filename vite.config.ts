import { defineConfig } from "vite";
import { areaEditorPlugin } from "./tools/vite-area-editor-plugin";

export interface ChunkGroup {
  name: string;
  test: RegExp;
  priority: number;
  includeDependenciesRecursively?: boolean;
}

export const chunkGroups: ChunkGroup[] = [
  { name: "vendor-pixi", test: /node_modules\/pixi\.js\//, priority: 30 },
  { name: "vendor-three", test: /node_modules\/three\//, priority: 30 },
  { name: "vendor-ink", test: /node_modules\/inkjs\//, priority: 25 },
  { name: "area-content", test: /\/content\/(areas|props)\//, priority: 20 },
  { name: "critter-content", test: /\/content\/(critters|fixtures)\//, priority: 19 },
  {
    name: "audio-scores",
    test: new RegExp(
      "/src/platform/(" +
        "scores(-[a-z0-9]+)?|score-liner-notes|stingers|footstep-foley|" +
        "audio-(recipes|cue-recipes(-[a-z0-9]+)?|effects|playback|settings)|" +
        "voice(s|-catalog|-audition)|music-(synth|mix)|(weather-)?ambience(-accents)?|" +
        "home-record-prefs|jukebox-favorites|postcard-album|minigame-ledger|visited-areas" +
        ")\\.ts",
    ),
    priority: 18,
    includeDependenciesRecursively: false,
  },
  {
    name: "ui-minigames",
    test: /\/src\/ui\/(claw|skee|mole|comet|cook|fish|taco|arcade|minigame-weather)(-[a-z]+)?\.ts/,
    priority: 18,
    includeDependenciesRecursively: false,
  },
  {
    name: "ui-journal-modals",
    test: /\/src\/ui\/journal-[a-z-]+\.ts/,
    priority: 18,
    includeDependenciesRecursively: false,
  },
  {
    name: "ui-overlays",
    test: /\/src\/ui\/|\/src\/platform\/postcard-stamps\.ts/,
    priority: 17,
    includeDependenciesRecursively: false,
  },
  {
    name: "render-engine",
    test: /\/src\/render\/|\/src\/platform\/(reduced-motion|weather-prefs)\.ts/,
    priority: 16,
    includeDependenciesRecursively: false,
  },
  {
    name: "world-content",
    test: /\/content\/(?!qa\/)/,
    priority: 15,
    includeDependenciesRecursively: false,
  },
  {
    name: "core-engine",
    test: /\/src\/core\//,
    priority: 14,
    includeDependenciesRecursively: false,
  },
  // The 3D scene files `index.html` draws with, one layer per chunk: each only
  // imports from the ones above it.
  {
    name: "scene-art",
    test: new RegExp(
      "/(campaign-math|clay|contraptions|drawn|paint|rides|treats|village)\\.js$",
    ),
    priority: 13,
    includeDependenciesRecursively: false,
  },
  {
    name: "scene-wool",
    test: /\/src\/wool\/[a-z-]+\.js$/,
    priority: 13,
    includeDependenciesRecursively: false,
  },
  {
    name: "scene-cast",
    test: /\/(foliage|land|scene-kit|small-critters)\.js$/,
    priority: 13,
    includeDependenciesRecursively: false,
  },
  {
    name: "scene-town",
    test: /\/town-indoor\.js$/,
    priority: 13,
    includeDependenciesRecursively: false,
  },
  {
    name: "scene-school",
    test: /\/(mill-world|school-world)\.js$/,
    priority: 13,
    includeDependenciesRecursively: false,
  },
  {
    name: "scene-wild",
    test: /\/nature-world\.js$/,
    priority: 13,
    includeDependenciesRecursively: false,
  },
];

// `/` is the 3D game. The PixiJS page it replaced stays for development and tests.
const pages: Record<string, string> = { play: "index.html" };
const devPages = {
  ...pages, game: "classic.html", gallery: "ui-gallery.html", editor: "area-editor.html",
};

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [areaEditorPlugin()],
  server: {
    port: 5173,
    strictPort: true,
    watch: { ignored: ["**/dist/**", "**/dist-harness/**", "**/ios/**",
      "**/.derived-data/**", "**/art/scratch/**", "**/art/review/**"] },
  },
  preview: { port: Number(process.env.CLOVERHOLLOW_E2E_PORT ?? 4173), strictPort: true },
  build: {
    outDir: mode === "harness" ? "dist-harness" : "dist",
    // PixiJS 8 is one atomic ~610 kB (176 kB gzip) vendor chunk that cannot be
    // split internally without circular class-extends errors. Three.js is another,
    // and `classic.html` never loads it. All app and content chunks stay below 500 kB.
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      input: mode === "development" || mode === "harness" ? devPages : pages,
      output: {
        codeSplitting: { groups: chunkGroups },
      },
    },
  },
}));
