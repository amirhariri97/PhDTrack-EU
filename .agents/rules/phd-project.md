# EU PhD Application Project Rules

This workspace is the user's **EU PhD Application Project** connected directly to the **PhDTrack EU** app.

- **Personal data folder (`my-phd/`)**: Gitignored. Contains the user's CV (e.g., `my-phd/cv.pdf` or `my-phd/cv.md`) and the live-synced tracker database file `my-phd/positions.json`. Never commit `my-phd/` to Git.
- **When the user pastes a PhD position link**: Always read and follow `.agents/skills/phd-link-intake/SKILL.md` to extract the posting details, evaluate Fit (1–5) & Priority against the user's CV in `my-phd/`, and upsert the result into `my-phd/positions.json`.
- **When the user uploads a CV**: Save a copy into `my-phd/` (e.g., `my-phd/cv.pdf` or `my-phd/cv.md`) so future link evaluations can reference it automatically.
