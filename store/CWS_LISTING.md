# Bookie Chrome Web Store submission

## Store listing

| Field | Value |
| --- | --- |
| Title | Bookie for Canvas: Themes, Search & Grades |
| Summary | Makes Canvas look better and work faster: themes, grades, to-dos, search, previews and what’s new in your classes. |
| Category | Education |
| Primary language | English (United States) |
| Extension icon | `public/icon/128.png` is included in the ZIP as `icon/128.png`. If the dashboard asks for a separate upload, use the same PNG. |
| Screenshots | Upload `01-bookie-for-canvas.png` through `05-grades.png` in numerical order from `store/assets/` (the store takes five). `extra-peek.png` is a spare that can replace any of them. All are shot on a Canvas mock (`store/canvas-mock.mjs`) with fictional students and courses. Regenerate with `node store/capture.mjs` after `npm run build`. |
| Small promo tile | Upload `store/assets/promo-small-440x280.png`. |
| Marquee promo tile | Upload `store/assets/marquee-1400x560.png`. |
| Promotional video | Leave blank. |
| Official URL, Homepage URL, Support URL | Leave blank. Keep the built-in Chrome Web Store support experience available. |
| Mature content | Leave off. |

### Detailed description

```text
Bookie makes Canvas look better and work faster. It is free, private, and the whole extension is under 250 KB.

• Themes. Drawn scenes and rich color themes, light, dark or automatic. Pick one in a tap from the Bookie sidebar, or make your own.
• Class Search. Press Ctrl+K (⌘K on Mac) on any Canvas page and search every assignment, discussion, announcement, quiz, page and file in all your classes, or jump straight to a class's grades, modules or syllabus. Enter opens it; Shift+Enter peeks.
• What's New. See what your teachers added since you last looked: a "New" tag next to each new file, page and assignment, a count on the course card, and a list at the top of Ctrl+K. Opening something marks it seen.
• Peek. Preview pages, assignments, discussions and files without leaving the page. Hover a link or press Space on it, and use the arrow keys to walk the module. Quizzes always open in Canvas.
• Grades and what-if. Every course grade at a glance, an estimated GPA, what-if scores and the mark you need on the final. Estimates never change grades at school.
• To-dos. Today's Canvas work and your own tasks in one list, with a streak to keep you going.
• Your dashboard, your way. Columns, card style, grade badges on cards, and hide Canvas's To Do list or old courses.
• Extras, tucked away. Focus timer, notes and flashcards, a weekly planner and a breathing break.

A short welcome tour sets up your theme and dashboard in under a minute.

Bookie also works on Brightspace, Blackboard, Moodle and Google Classroom; features vary by platform. To see the planner without a school account, select Try sample planner in the popup.

After you allow LMS access, Bookie reads course information, deadlines, course content titles and available grades using your existing session, with read-only requests to your school's own site. School data stays in your browser. Chrome can sync your settings and themes. Bookie is free and open source, with no account, developer-operated servers, analytics or tracking. On quizzes and exams Bookie turns itself off.

Bookie is independently developed and is not affiliated with, sponsored by, or endorsed by Instructure or Canvas, D2L or Brightspace, Anthology or Blackboard, Moodle, or Google. Product names identify compatible services.
```

## Privacy practices

### Single purpose description

```text
Bookie gives students a study workspace alongside their learning management system. It brings coursework, study planning and related study tools into one place.
```

### Permission justifications

Use the corresponding text for each permission field shown. Some dashboard versions combine required and optional hosts under **Host permission justification**. In that field, paste both host paragraphs. If there is no resources field, include that paragraph in reviewer instructions.

| Manifest entry | Copy to the permission justification |
| --- | --- |
| `storage` | Bookie saves preferences and themes in Chrome sync storage. It uses local extension storage for LMS snapshots, personal tasks, planner blocks, grade estimates, focus state and uploaded images. Notes and flashcards are stored locally in IndexedDB. |
| `alarms` | Bookie schedules the end of a focus or break phase and updates the toolbar timer badge while a timer is running, including when the popup is closed. |
| `scripting` | Bookie registers its bundled scripts and CSS for a custom school site after the user explicitly grants Chrome access to that site. Bookie removes the registration when access is removed. |
| `activeTab` | When the user opens Bookie from the toolbar, the popup reads the active tab’s URL to offer setup for a recognizable custom school site when needed. This uses temporary access and needs no tabs or browsing-history permission. |
| `notifications` (optional) | Bookie requests notification permission only when the user enables focus notifications. It shows a local notification when a focus or break timer ends. |
| `host_permissions` | The required HTTPS matches cover vendor-hosted Canvas, Brightspace, Blackboard, MoodleCloud and Google Classroom sites. After the user allows LMS access in Bookie, the content script adds themes and study tools there and reads the data available to the user. Canvas API reads are same-origin HTTPS GET requests. |
| `optional_host_permissions` | Schools can host their LMS at arbitrary HTTPS hostnames. Bookie requests only the specific school site that the user selects and checks Chrome’s grant before registering its script there. The wildcard declaration lets Chrome accept such a request and does not grant access to other sites. |
| `web_accessible_resources` | Bookie exposes only its bundled 48px logo, wordmark image and wordmark font for the LMS sidebar. Chrome issues dynamic resource URLs. The HTTPS match supports user-approved school domains. |

### Remote code

Select **No, I am not using remote code**. If the dashboard offers an explanation, paste this text.

```text
All Bookie code is bundled in the package. User-selected study music opens in a third-party provider iframe isolated from extension APIs. User-provided theme images are loaded as images. LMS responses are parsed as data.
```

### Data usage disclosures

Disclose locally handled data. The developer does not receive any of the following categories.

| Dashboard data category | Selection | Basis |
| --- | --- | --- |
| Personally identifiable information | Check | Students can identify themselves or others in locally saved notes, flashcards or task text. Bookie does not ask for account details. |
| Health information | Leave unchecked | No health fields or health data integration. |
| Financial and payment information | Leave unchecked | No payment or financial data features. |
| Authentication information | Leave unchecked | Chrome attaches the existing LMS session to same-origin requests. Bookie does not access credential fields or read or store credentials or cookies. |
| Personal communications | Leave unchecked | Bookie does not read LMS messages, email or chat. |
| Location | Leave unchecked | Bookie does not collect location. Optional third-party requests expose ordinary browser network information to the chosen provider. |
| Web history | Leave unchecked | Bookie uses the current school site and stores links to courses and assignments, without tracking the pages the user visited. |
| User activity | Check | Bookie keeps local completion counts and focus timer activity for its progress and timer features. It does not monitor site clicks or keystrokes. |
| Website content | Check | Bookie reads courses, deadlines, grades and assignment information from supported school sites. |

Check all three **Limited Use** certifications after taking the publisher's review of this disclosure. Bookie’s implementation supports the certifications for sale or transfer, use related to the single purpose, and creditworthiness or lending.

### Privacy policy URL

Paste the public HTTPS URL serving `docs/privacy.html` here. Open it signed out to verify anonymous access. A repository file link shows the HTML source, so serve the file through GitHub Pages (branch `main`, folder `/docs`) or any public static HTTPS host.

## Test instructions

Leave test account fields blank. Paste the following into the instructions field.

```text
You can test Bookie with a fresh Chrome profile. No UF Canvas login, Google account, or test credentials are needed for the sample workflow.

1. Open Bookie from Chrome’s Extensions menu or pin it and click its toolbar icon. In Today, review the school website access notice. Add a personal task, then switch among Today, Grades, Themes and Focus. In Focus, start and pause the timer. A fresh profile has no school grades until a supported LMS supplies them.
2. Click the Settings gear. In Appearance, select Light or Dark. In Themes, click New theme or Remix on a preset, change the name or a color and choose Save and use. Press Ctrl+K (Cmd+K on Mac) in Settings to open the command palette. Search for “dark” and press Escape to close it.
3. In Settings → Your data, click Try sample planner. Sample week shows fictional assignments and study blocks. Use a task’s Plan on… menu or drag it onto a day. Select Sample grades, change a course's credits or the Target cumulative GPA, then enter Current grade 90%, Final is worth 25%, and Target 90% in the final-score calculator. It displays 90% needed. Changes to the sample reset when you leave it and do not change your planner or school records.
4. Click Week planner in the Planner navigation to explore the regular full-page workspace. Your sample blocks are absent. Click Agenda to see the personal task you made in the popup.
5. If you already have Google Classroom access, click Allow LMS access in the popup or in Settings → Your data. Open or reload https://classroom.google.com/ in that profile, then open the Bookie sidebar. Bookie can read visible course names and links from the class list. Classroom supports themes, personal tasks, focus and notes through Bookie. Use the bundled sample in step 3 to test coursework deadlines and grades without a school account.
6. Optional permissions: in Settings → Focus timer enable desktop notifications to see Chrome’s notification prompt. In Settings → School websites, entering a custom LMS address requests only that HTTPS site. The sidebar uses three bundled web-accessible assets, a logo, a wordmark and a font, with dynamic resource URLs.
```

## Distribution and submission

| Field | Value |
| --- | --- |
| Visibility | Public |
| Regions | All regions |
| Pricing | Free, with no in-app purchases |
| Verified publisher or trader status | Complete account-level fields using the publisher's legal status and verified contact details. These are account-specific. |
| Publishing | Submit for review after confirming the public privacy URL. Choose the dashboard's manual publish option if the release date needs to be controlled. |

See [store listing fields](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [privacy practices](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), [local data handling](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), and [test instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions).

## Preflight audit for the publisher

- **Purpose and branding.** One student study workspace tied to LMS coursework. The name leads with the independent Bookie brand and names Canvas only to say what it works with ("for Canvas"); the summary has no vendor marks. The listing identifies compatibility and discloses non-affiliation. Artwork shows fictional courses and the original Bookie logo.
- **Execution and access.** MV3 service worker and locally bundled code. The extension page CSP allows `script-src 'self'` and blocks plugins. Required permissions cover the listed features, optional notifications have a feature prompt, and custom host access requires a site-specific Chrome grant. The two web-accessible resources have dynamic URLs.
- **User data.** In-product affirmative consent precedes LMS reads. Canvas API calls stay on the current HTTPS school origin, use GET and reject redirects. The privacy page covers local storage, Chrome sync, optional provider content and exports. The policies use the same disclosures as the listing, including Limited Use.
- **Listing quality and safety.** Reviewers can test real screens with the built-in sample dataset. Bookie contains no ads, payments, gambling features, tracking, injected remote scripts or quiz assistance. Quiz Safe Mode is covered by browser tests. The store assets and the extension package are uploaded separately.
- **Publisher-side review.** Google evaluates the live listing, accessible privacy URL, account information and uploaded package after submission. Verify account email and enable 2-Step Verification before submitting. See [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies), [Manifest V3 requirements](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements) and [store image specifications](https://developer.chrome.com/docs/webstore/images).
