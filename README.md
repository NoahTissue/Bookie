<p align="center">
  <img src="store/assets/store-icon-128.png" width="84" alt="Bookie for Canvas icon" />
</p>

<h1 align="center">Bookie for Canvas</h1>

<p align="center">
  <strong>Canvas, upgraded — without the bloat.</strong><br/>
  Themes, dark mode, <code>Ctrl+K</code> Class Search, Peek previews, What's New badges, GPA &amp; final exam what-if tools.<br/>
  Free, open source (MIT), under 250 KB, no account, no ads, no tracking.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/bookie-for-canvas-themes/elhpabcpmojkdfiibemkbhngllnkmjpe?utm_source=github&utm_medium=readme&utm_campaign=repo"><strong>Install on Chrome Web Store</strong></a>
  &nbsp;&bull;&nbsp;
  <a href="https://noahtissue.github.io/Bookie/">Website</a>
  &nbsp;&bull;&nbsp;
  <a href="https://noahtissue.github.io/Bookie/privacy.html">Privacy Policy</a>
</p>

<p align="center">
  <img src="store/assets/01-bookie-for-canvas.png" alt="Bookie for Canvas before and after comparison" width="100%" />
</p>

Works on **Chrome, Brave, Edge, and Arc**. Also supports Brightspace, Blackboard, Moodle, and Google Classroom (features vary by platform).

## Features

- **Themes & dark mode** — Drawn scenes and rich color themes in light, dark, or automatic mode. Pick a preset in a tap or create your own.
- **Class Search (`Ctrl+K` / `⌘K`)** — Search every assignment, discussion, announcement, quiz, page, and file across all your classes from any Canvas page. `Enter` opens; `Shift+Enter` peeks.
- **What's New badges** — Spot files, pages, and assignments added since you last looked, on course cards, next to links, and at the top of `Ctrl+K`.
- **Peek previews** — Hover a link or press `Space` to preview pages, assignments, discussions, and files in place. Quizzes always open in Canvas.
- **Grades, GPA & what-if** — Course grades at a glance, estimated GPA, hypothetical what-if scores, and a final exam calculator. Estimates never change grades at school.
- **To-dos & weekly planner** — LMS deadlines and personal tasks together, study blocks with calendar export (`.ics` / Google / Outlook), and a streak.
- **Study tools, tucked away** — Focus timer, local notes and flashcards, and a breathing break.
- **Quiz Safe Mode** — Bookie turns itself off during quizzes and exams.

## Privacy

Bookie has **no separate account, no developer-operated servers, no analytics, and no tracking**. After you allow LMS access, Bookie makes read-only requests to your school's own site using your existing browser session. School data stays in your browser; Chrome can sync your settings and themes. See [PRIVACY.md](PRIVACY.md).

## Screenshots

| Themes | Class Search |
| --- | --- |
| ![Themes](store/assets/02-themes.png) | ![Class Search](store/assets/03-class-search.png) |
| **What's New** | **Grades & What-if** |
| ![What's New](store/assets/04-whats-new.png) | ![Grades](store/assets/05-grades.png) |

## Build from source

Requires Node.js 22.12 or later:

```bash
npm ci
npm run build
```

Then load `dist/chrome-mv3` as an unpacked extension at `chrome://extensions`. See [DEVELOPMENT.md](DEVELOPMENT.md) for architecture and testing details.

## License

[MIT License](LICENSE). Bookie is independently developed and is not affiliated with, sponsored by, or endorsed by Instructure or Canvas, D2L or Brightspace, Anthology or Blackboard, Moodle, or Google. Product names identify compatible services.
