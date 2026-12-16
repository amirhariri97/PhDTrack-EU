---
name: phd-link-intake
description: Extracts structured EU PhD position details from one or more pasted job/program URLs, evaluates Fit (1-5) and Priority (high/medium/low) against the user's CV in my-phd/, and writes the position directly into my-phd/positions.json so PhDTrack EU displays it live.
---

# PhD Link Intake & CV Fit Evaluation

Use this skill whenever the user pastes one or more EU PhD position URLs (or asks to analyze, score, or add a PhD opening to PhDTrack EU).

## Workflow

### 1. Load the User's CV
- Look inside `my-phd/` for the user's CV (e.g. `my-phd/cv.pdf`, `my-phd/cv.md`, or `my-phd/cv.txt`).
- Read the CV using `read_file` to understand their degrees, research topics, thesis, publications, technical skills, languages, and mobility/residency history (relevant for MSCA rules).
- If no CV file exists in `my-phd/` yet, ask the user to upload their CV in chat (and save it into `my-phd/`) before scoring Fit & Priority — or extract the position first with a note that Fit/Priority is pending CV review.

### 2. Fetch & Extract Position Details
- Retrieve the full posting from the pasted URL (use `search_web` or the `browser` subagent if the portal is JS-rendered).
- Extract:
  - `title`: Exact PhD project or program title
  - `university`: Institution name
  - `country` & `city`: EU country and city
  - `positionType`: `"advertised_position"` | `"doctoral_program"` | `"fellowship"`
  - `deadline`: `"YYYY-MM-DD"` (or `null` with `isRollingDeadline: true` if rolling/open until filled)
  - `url`: Canonical application URL
  - `checklist`: Specific required documents mentioned in the posting (e.g. `Tailored CV`, `Motivation Letter`, `Research Proposal`, `BSc / MSc Transcripts`, `Reference Letters (2)`, `English Certificate`)
  - `tags`: 2–5 concise topic/scheme tags (e.g. `MSCA`, `TV-L E13`, `Hydrology`, `Machine Learning`)
  - `notes`: Funding/contract details, supervisor/PI name & email, duration, and any special instructions

### 3. Score Fit (1–5) & Priority (`high` | `medium` | `low`) Against the CV
Evaluate the position using these three weighted criteria:
1. **Research topic & methods alignment**: How closely the project matches the user's CV, thesis, methods, and publications.
2. **Hard eligibility & requirements match**: Degree requirements, required technical/domain skills, language requirements, and mobility rules (e.g., MSCA 12-month rule).
3. **Deadline urgency**: Boost `priority` to `"high"` if Fit is ≥ 4 and the deadline is within 14 days; lower to `"low"` if eligibility fails or Fit ≤ 2.

Produce:
- `fitScore`: integer `1`–`5`
- `priority`: `"high"` | `"medium"` | `"low"`
- `pros`: Concrete strengths relative to the user's CV
- `cons`: Gaps, risks, or eligibility caveats relative to the user's CV
- `alignmentNotes`: Specific angle to emphasize in the motivation letter / research statement

### 4. Write Directly into `my-phd/positions.json`
- Read `my-phd/positions.json` (if it does not exist, start with `[]`).
- Check for an existing entry with the same normalized `url` (update it in place if found; otherwise prepend the new object).
- Use this exact schema:
```json
{
  "id": "<uuid-v4>",
  "title": "...",
  "university": "...",
  "country": "...",
  "city": "...",
  "positionType": "advertised_position",
  "status": "saved",
  "result": "pending",
  "deadline": "YYYY-MM-DD",
  "isRollingDeadline": false,
  "url": "https://...",
  "fitScore": 4,
  "priority": "high",
  "pros": "...",
  "cons": "...",
  "alignmentNotes": "...",
  "tags": ["..."],
  "notes": "...",
  "createdAt": "<ISO-8601>",
  "updatedAt": "<ISO-8601>",
  "checklist": [
    { "id": "<uuid-v4>", "positionId": "<same-id>", "label": "Tailored CV", "isDone": false, "sortOrder": 0 }
  ],
  "events": []
}
```
- Write the updated JSON array back to `my-phd/positions.json`. PhDTrack EU automatically live-syncs the file within ~3 seconds.
- Reply concisely with the extracted summary, Fit/Priority verdict, and key CV alignment takeaways.
