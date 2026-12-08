#Vercel\link--https://internmatch-ai-snowy.vercel.app/

# InternMatch AI

**Chosen Vertical:** Campus

InternMatch AI is a responsive, client-side web platform built for college students to discover high-fit campus internships, understand *why* each role matches their academic profile, simulate the impact of learning missing skills, generate tailored application pitches, and track every application from bookmark to offer.

---

## Live & Repository Links

- **Live Application URL:** `[LIVE_APPLICATION_URL_PLACEHOLDER]` *(e.g. `https://internmatch-ai.vercel.app`)*
- **GitHub Repository URL:** `[GITHUB_REPOSITORY_URL_PLACEHOLDER]` *(Configured remote: `https://github.com/officialutkarsh777-web/internmatch-ai`)*

---

## Problem Identified

College students searching for internships face four recurring obstacles:
1. **Opaque keyword filtering:** Campus job boards show long lists of roles without explaining why a student is a strong or weak fit for a given internship.
2. **Eligibility mismatches:** Students waste time applying to roles whose graduation batch, CGPA threshold, work mode, or schedule conflicts with their semester calendar.
3. **Unclear upskilling ROI:** Students rarely know which missing technical skill would unlock the most internships for their specific profile.
4. **Fragmented tracking:** Campus placement drives, referrals, and off-campus applications end up scattered across spreadsheets, emails, and bookmarks.

---

## Target Audience

- **Undergraduate & Postgraduate Campus Students** (especially 2nd–4th year engineering, computer science, data, and design students preparing for summer/winter internships and PPO conversions).
- **Campus Placement & Career Readiness Cells** seeking a transparent tool to help students evaluate role readiness and close skill gaps before recruitment drives.

---

## Proposed Solution

InternMatch AI replaces blind job-board scrolling with an **explainable, campus-first internship matching workspace**:
- Computes a real-time **0–100% Match Score** for every internship against the student's live Campus Profile.
- Breaks down every score into four transparent pillars (**Skills**, **Track Alignment**, **Work Mode & City**, and **Batch/CGPA/Stipend Eligibility**).
- Runs a **Skill-Gap Impact Simulator** that calculates the exact `+X%` average match boost a student gains by learning each missing skill.
- Provides a one-click **AI-Tailored Campus Pitch Generator** and a full **Application Pipeline Tracker** with `localStorage` persistence and CSV export.

---

## Approach and Matching Algorithm

InternMatch AI uses a deterministic, zero-API-key client-side scoring engine (`assets/js/matcher.js`) so results are instant, reproducible, private, and free of external runtime secrets.

### Composite Score Formula

$$\text{MatchScore} = \text{round}\big(0.55 \cdot S_{\text{skills}} + 0.18 \cdot S_{\text{track}} + 0.12 \cdot S_{\text{mode}} + 0.15 \cdot S_{\text{eligibility}}\big)$$

1. **Skills Overlap & Semantic Adjacency ($55\%$ weight):**
   - Required skills carry **$78\%$** of the skill score; bonus skills carry **$22\%$**.
   - **Exact skill match:** `1.0` credit.
   - **Adjacent / transferable skill match** (via `SKILL_ADJACENCY`, e.g., `React` $\leftrightarrow$ `Next.js` / `TypeScript`, `Python` $\leftrightarrow$ `FastAPI` / `Scikit-learn`): `0.55` credit for required skills (`0.45` for bonus skills).
2. **Track Alignment ($18\%$ weight):**
   - `100` if the internship's track is in the student's preferred tracks, `55` for an adjacent domain (`TRACK_ADJACENCY`), `22` otherwise.
3. **Work Mode & Campus City Fit ($12\%$ weight):**
   - Evaluates `Remote`, `Hybrid`, `On-site`, or `Flexible` preferences alongside the student's campus city.
4. **Campus Eligibility & Stipend Fit ($15\%$ weight):**
   - Checks graduation batch eligibility (`40` pts), minimum CGPA cutoff (`35` pts), and minimum expected monthly stipend (`25` pts), surfacing human-readable eligibility notes.

### Skill-Gap Impact Simulation

For every unacquired skill appearing in campus listings, `analyzeSkillGaps()` temporarily simulates adding that skill to the student's profile and computes:
- Average match score gain (`+X.X%`) across all active roles
- Number of roles positively impacted
- Number of roles promoted across the `75%+` Strong Fit threshold

---

## Technology Stack

- **Frontend:** Semantic HTML5, CSS3 (custom responsive design system with CSS variables & Light/Dark themes), Vanilla JavaScript (ES6+ modular IIFE architecture)
- **Persistence:** Browser `localStorage` (`assets/js/storage.js`) for profile, bookmarks, tracked applications, learning plan, readiness checklist, theme, and active tab
- **Deployment / Runtime:** Zero-build static architecture (no bundler or external runtime dependencies required; works via any static host or local HTTP server)

---

## Main Features and Usage

1. **Discover & Match (`Discover` tab):**
   - Live KPI cards (`Strong Matches 75%+`, `Avg Match Score`, `Bookmarked Roles`, `Tracked Applications`).
   - Instant search across titles, companies, skills, and cities; quick track pills; work mode, minimum match %, minimum stipend, PPO-only, and bookmarked-only filters; sorting by Match %, Stipend, Deadline, or Recency.
   - **Match Breakdown Modal:** Inspect the 4-pillar score bars, exact vs. transferable vs. missing skills, eligibility checks, and role deliverables.
   - **Quick Apply & AI Pitch Modal:** Auto-generates a personalized pitch from your profile and project highlight, lets you edit/copy/regenerate it, and saves the submission straight to your tracker.
2. **Hackathons & Tech Events (`Events` tab):**
   - Discover campus hackathons, tech summits, hands-on workshops, and coding contests ranked by your Campus Profile skill fit (`computeEventFit()`), highlighting events that close skills in your Learning Plan or offer direct PPIs.
   - Filter by event type, format (`Online`, `Hybrid`, `In-Person`), PPI / Internship Track, and Saved & Registered events, with persistent RSVP/Interested tracking and an Agenda & Fit modal.
3. **Campus Feed & Builders (`Feed` tab):**
   - Instagram-style campus community feed with clickable creator stories, **Follow / Following** toggles, live follower counts, and a **Create Post** composer (caption, category tag, visual theme banner or uploaded image, and optional project link).
   - Interactive likes, expandable comment drawers, saved posts, and free **Campus Boost Credits** (10 free credits included) to feature posts on the feed.
4. **Application Pipeline Tracker (`Tracker` tab):**
   - Track internships across `Saved`, `Applied`, `Shortlisted`, `Interview`, `Offer`, and `Withdrawn`.
   - Inline interview date picker, prep notes editor, saved pitch viewer, one-click stage advancement, **Log External Role** form, and **Export CSV**.
4. **Skill Insights & Campus Readiness (`Skill Insights` tab):**
   - Ranked list of missing skills sorted by simulated match boost, with one-click `+ Learning Plan` or `+ I Know This` actions.
   - Interactive **My Learning Plan** and **Campus Readiness Checklist**.
5. **Campus Profile (`Campus Profile` tab):**
   - Edit academic info (college, degree, batch, CGPA, city), stipend/mode preferences, portfolio URL, project highlight, skills, and preferred tracks — recalculating all match scores live.
6. **Theme & Demo Reset:**
   - Persistent Light/Dark mode toggle and one-click **Reset Demo** button in the header.

---

## Local Installation Instructions

Because InternMatch AI is a zero-dependency static web application, no `npm install` or API keys are required.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/officialutkarsh777-web/internmatch-ai.git
   cd internmatch-ai
   ```
2. **Start a local static server** (choose any option below):
   - **Windows PowerShell (no extra tools required):**
     ```powershell
     powershell -ExecutionPolicy Bypass -File server.ps1
     ```
     Then open `http://localhost:8080`.
   - **Python (if installed):**
     ```bash
     python -m http.server 8080
     ```
   - **Node.js (if installed):**
     ```bash
     npx serve .
     ```
   - **VS Code:** Open the folder and click **Go Live** (Live Server extension) on `index.html`.
   - **Standalone Single-File HTML (Offline / Portable):** Double-click `internmatch-ai.html` directly in any browser — all CSS and JS are bundled inline with zero external files required. Rebuild it anytime after editing `assets/` with:
     ```powershell
     powershell -ExecutionPolicy Bypass -File build-single-html.ps1
     ```

---

## Deployment Instructions

InternMatch AI can be deployed directly as a static site with **no build command** (`Build command: none`, `Output directory: .` or root):

- **GitHub Pages:**
  1. Push the repository to GitHub (`main` branch).
  2. Go to **Settings → Pages → Deploy from a branch**, select `main` and `/ (root)`, then save.
- **Vercel:**
  1. Import the GitHub repository in Vercel.
  2. Leave **Framework Preset** as `Other` and **Build Command** empty (output directory `.`).
  3. Deploy.
- **Netlify / Cloudflare Pages:**
  1. Connect the repository, set build command to empty (or none), and publish directory to `.`.

---

## Assumptions and Limitations

- **Curated & Web-Sourced Campus Dataset:** `assets/js/data.js` combines curated campus startup listings with publicly sourced student internship programs (Google STEP, Microsoft University & Explore, Amazon SDE Intern, GitHub Octernships, Google Summer of Code) and real hackathons/tech conferences (GENISYS at MNIT Jaipur, HackTU, Build Setu, WEBATHON 3.0, MLH Hack Days, KubeCon India, React India, PyConf Hyderabad, India AI Impact Summit), linking directly to official portals where available rather than live-scraping external ATS feeds at runtime.
- **Client-Side Persistence Only:** All user data (profile edits, bookmarks, applications, notes, checklists) is stored locally in the browser's `localStorage`. Clearing browser site data resets storage, and data does not sync across separate devices unless exported via CSV.
- **Deterministic Pitch Generation:** Tailored application pitches are generated locally using template synthesis over the student's profile and matched skills so the app requires zero backend servers or third-party LLM API keys.
