# Changelog

## Unreleased

- Renamed back to BIXSO Company OS (was BIXSO Service OS). The repository moves to BIXSO-Company-OS; old links redirect. The npm package name is now `bixso-company-os`. Saved data formats are unchanged.
- Write "Service Place" (two words), the product's name.
- README: who it's for now includes business analysts.
- CI runs on Node.js 22 and 24 (the supported range in `engines`).
- Component, prop and style names use "assistant" instead of an internal persona name, finishing the rename from 0.2.0-beta.2. Nothing visible or saved changes.
- The README image shows the current app.

## 0.2.0-beta.3 · 2026-11-28

- Fix: opening a Flow no longer shows "Activity could not be loaded". The local preview returns an empty activity list in the shape the screen expects.
- Upgrade React and React DOM to 19.3.1, Vite to 8.3.8 and lucide-react to 1.80.0; GitHub Actions to v7.

## 0.2.0-beta.2 · 2026-11-28

- Renamed to BIXSO Service OS (was BIXSO Company OS). The repository moved to BIXSO-Service-OS; old links redirect.
- Interface uses general terms: task cost instead of an internal unit, and "the assistant" and "Flow Designer" instead of an internal persona name. Saved data fields are unchanged.
- Code comments are in English.
- Docs: trademark policy (TRADEMARKS.md), code of conduct, DCO sign-off for contributions with a pull-request check, Dependabot, community and BIXSO OS family links in the README, and package metadata.

## 0.2.0-beta.1 · 2026-11-26

- First public beta: Company, Flow and Work in a local web app, Create Studio, sample data in browser storage.
