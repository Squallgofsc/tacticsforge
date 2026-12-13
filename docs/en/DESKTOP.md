# Desktop app (Tauri) and PWA

> French version: [../DESKTOP.md](../DESKTOP.md)

## PWA (browser, installable)

The Vite build (`npm run build`) is an installable PWA:

- `public/manifest.webmanifest`: name, colors, 192/512 icons (generated procedurally, zero copyright);
- `public/sw.js`: cache-first service worker (app shell + game assets, versioned by the `CACHE` constant);
- automatic registration in production only (`src/runtime/pwa.ts`).

Local service worker testing: `npm run build && npm run preview` (the SW is not registered in dev).

## Desktop (Tauri 2)

The full scaffolding is in `src-tauri/`:

- `tauri.conf.json`: 1280×800 window, `frontendDist: "../dist"` (the Vite build serves as the UI), `devUrl` for hot reload;
- `Cargo.toml` / `build.rs` / `src/main.rs`: minimal Tauri shell, no custom commands.

### Building (on your machine)

Prerequisites: Rust (rustup), and on Linux `libwebkit2gtk-4.1-dev libgtk-3-dev`; on Windows, Visual Studio Build Tools + WebView2; on macOS, Xcode CLT.

```bash
npm install
npm run build
cargo install tauri-cli --version "^2"
cargo tauri dev      # development (hot reload)
cargo tauri build    # installers (exe/msi, dmg/app, deb/AppImage)
```

Alternative without the CLI: `npm run build` then `cargo run` in `src-tauri/`.

### Full icon set

Base icons (32/128/256/512) are provided. To generate the full per-platform icon set (.ico, .icns):

```bash
cargo tauri icon public/icon-512.png
```

### How it works

The window loads the static Vite build: the demo (`dist/`) bundles the CC0 pack and the project's assets, the editor is reachable via `editor.html`. The runtime and rendering are identical to the browser; no Tauri-specific API is used, which guarantees that the same project works on web, PWA and desktop.
