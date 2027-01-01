# Application de bureau (Tauri) et PWA

> English version: [en/DESKTOP.md](en/DESKTOP.md)

## PWA (navigateur, installable)

Le build Vite (`npm run build`) est une PWA installable :

- `public/manifest.webmanifest` : nom, couleurs, icônes 192/512 (générées procéduralement, 0 droit d'auteur) ;
- `public/sw.js` : service worker cache-first (app shell + assets du jeu, versionné par la constante `CACHE`) ;
- enregistrement automatique en production uniquement (`src/runtime/pwa.ts`).

Test local du service worker : `npm run build && npm run preview` (le SW n'est pas enregistré en dev).

## Desktop (Tauri 2)

Le scaffolding complet est dans `src-tauri/` :

- `tauri.conf.json` : fenêtre 1280×800, `frontendDist: "../dist"` (le build Vite sert d'interface), `devUrl` pour le hot reload ;
- `Cargo.toml` / `build.rs` / `src/main.rs` : shell Tauri minimal, sans commande personnalisée.

### Compilation (sur votre machine)

Prérequis : Rust (rustup), et sur Linux `libwebkit2gtk-4.1-dev libgtk-3-dev` ; sur Windows, Visual Studio Build Tools + WebView2 ; sur macOS, Xcode CLT.

```bash
npm install
npm run build
cargo install tauri-cli --version "^2"
cargo tauri dev      # développement (hot reload)
cargo tauri build    # installateurs (exe/msi, dmg/app, deb/AppImage)
```

Alternative sans la CLI : `npm run build` puis `cargo run` dans `src-tauri/`.

### Icônes complètes

Le jeu d'icônes complet par plateforme (.ico Windows, .icns macOS, logos Square) est fourni dans `src-tauri/icons/`, généré depuis `src-tauri/icons/source.png` (grille tactique 1024×1024, 0 droit d'auteur). Pour le régénérer :

```bash
npx tauri icon src-tauri/icons/source.png --output src-tauri/icons
```

### Binaires de release (CI)

À chaque tag `v*`, le workflow `release.yml` compile et attache automatiquement à la release GitHub :

- **Windows** : installateur `.exe` (NSIS) + `.msi` ;
- **Linux** : `.deb` + `.AppImage` + `.rpm` ;
- **macOS** : `.app` + `.dmg` universels (Intel + Apple Silicon).

Les binaires ne sont **ni signés, ni notarisés** : sur macOS, Gatekeeper demandera une confirmation au premier lancement (clic droit → Ouvrir) ; sur Windows, SmartScreen peut afficher un avertissement similaire. Une PR exécute en plus `cargo check` du cœur Rust (job `desktop` du workflow CI) pour valider la compilation sans attendre un tag.

### Fonctionnement

La fenêtre charge le build statique Vite : la démo (`dist/`) embarque le pack CC0 et les assets du projet, l'éditeur est accessible via `editor.html`. Le runtime et le rendu sont identiques au navigateur ; aucune API Tauri spécifique n'est utilisée, ce qui garantit que le même projet fonctionne web, PWA et desktop.

L'éditeur est **inclus dans les binaires desktop** : ouvrez-le depuis le jeu en cours avec le bouton **Éditeur** de la barre d'outils (ou « ← Retour au jeu » dans l'éditeur pour revenir).
