# Malayalam Caption Kit — desktop plugin candidate

Local MCP over stdio, with the same reviewed engine and exact locked runtime dependencies. This is a buildable source candidate, **not an installed or marketplace-approved plugin**. The current unreleased 2.2.0 source packages 16 MCP tools; published 2.1.0 packages 14.

From the source checkout, with Node 20+ and npm installed:

```sh
npm ci --ignore-scripts
npm ci --prefix mcp --ignore-scripts
node scripts/build-desktop-plugin.mjs /absolute/new/plugin-folder
# Build genuine native Pango/Cairo helpers for this Mac/Linux machine:
node scripts/build-desktop-plugin.mjs /absolute/new/native-plugin-folder --native
```

The build defaults to offline npm cache use; use `--online-deps` explicitly if the locked runtime dependencies are not cached. No package install scripts run. Native build requires compiler, pkg-config and Pango/Cairo/Fontconfig development libraries already installed; see core README. Native helper binaries link to local libraries and must be built/tested for each target environment. No Windows-native certification. Without them, discovery and text QC remain usable; actual rendering is unavailable.

Output is a new folder containing the portable manifests, skill, compiled engine, original engine source, canonical catalog, licensed font files, original license texts, native source, exact lockfiles, installed runtime dependencies and build receipt. No global config is edited; nothing is installed into a host.

For manual desktop installation use the [official local marketplace setup](https://developers.openai.com/plugins/build/plugins). [Desktop-only submission](https://developers.openai.com/plugins/deploy/desktop-only) is restricted to approved partners whose organization has been allowlisted by OpenAI. Public submission remains blocked until that approval and clean host installation testing. The package's `node` launch command requires a host PATH that resolves Node 20+.

The local server makes no network requests and requests no credentials. It accepts only bounded inline text and predefined catalog identifiers; no arbitrary user file paths. It returns data and assets to the calling host, which has its own privacy policy and permissions. It does not save files in user-selected locations, publish or claim video quality. Browser-only fonts remain metadata, not native-color rendering. The native build and MCP package do not prove host-specific model tool selection or asset upload support.

For a reproducible local protocol test from the source checkout:

```sh
node scripts/test-desktop-plugin.mjs /absolute/new/native-plugin-folder
```

This uses the locked MCP client from the source checkout to launch the **packaged** entry, compare all tool schemas with the contract, test strict inputs, and verify an actual PNG and ASS receipt when native helpers are present. It does not install the plugin into ChatGPT or any other host.
