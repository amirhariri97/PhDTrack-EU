# PhDTrack EU

A lightweight, local-first desktop application for tracking European PhD applications — advertised funded positions (MSCA, ERC, TV-L, employee contracts), structured doctoral programs (IMPRS, COFUND, ETH/EPFL), and fellowship/grant applications (DAAD, national scholarships).

Built with **Tauri v2**, **React**, **TypeScript**, **Tailwind CSS**, and **SQLite**.

## Features

- **Table + Slide-over Detail View**: Fast search, sorting, and filtering by status, country, application type, and priority.
- **Deadlines & Timeline Calendar**: Monthly calendar grid + chronological timeline grouped by urgency (*Overdue*, *Next 7 Days*, *Next 30 Days*, *Later*, *Rolling*) including interviews and follow-ups.
- **Per-Position Document Checklist**: Simple checkboxes with one-click suggestions for common EU application materials (CV, Motivation Letter, Research Proposal, Transcripts, References).
- **Fit & Priority Rating**: 1–5 star fit score, priority levels, pros/cons, research alignment notes, and tags.
- **Google Sheets CSV Importer**: Export your existing Google Sheet as `.csv` and import it with automatic column mapping.
- **Smart Deadline Urgency & Local OS Notifications**: Color-coded deadline pills and optional daily desktop reminders (configurable for 1, 3, 7, 14, 30 days ahead).
- **100% Local & Private**: All personal data is stored locally in a SQLite database in your OS application data directory — never uploaded to the cloud, and never committed to Git. Includes one-click JSON backup/restore and CSV export.

## Installing Prebuilt Binaries

Download the latest installer for **macOS (`.dmg`)**, **Linux (`.AppImage` / `.deb`)**, or **Windows (`.msi` / `.exe`)** from the [GitHub Releases](../../releases) page.

## Local Development

### Prerequisites

- [Node.js](https://nodejs.org/) (v20+)
- [Rust & Cargo](https://rustup.rs/) (required for compiling the native Tauri desktop binary)
- Platform Tauri prerequisites (on macOS: Xcode Command Line Tools; on Linux: `libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`)

### Commands

```bash
# Install frontend dependencies
npm install

# Run the native desktop app in development mode
npm run tauri dev

# Or preview the UI in your browser (uses localStorage fallback)
npm run dev

# Run unit tests
npm test

# Build a native installer for your OS
npm run tauri build
```

## Publishing a Release on GitHub

Push a version tag to trigger the automated cross-platform build workflow (`.github/workflows/release.yml`):

```bash
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions will build installers for macOS (Apple Silicon & Intel), Linux, and Windows and attach them to a draft GitHub Release.

## License

MIT — see [LICENSE](./LICENSE).
