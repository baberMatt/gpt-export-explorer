# GPT Export Explorer

The ChatGPT UI is a pain in the ass for actually exploring your chats. So I export my data and built this — browse by month, thumbnails for files (Dalle / user / root), citation popovers, and no giant JSON to choke on.

---

## Project layout

- **Project root** — Put your unzipped ChatGPT export here as a folder named `export/`.
- **`app/`** — The application code. Install dependencies and run all commands from inside `app/`.

```text
gpt-export-explorer/     ← project root
├── export/              ← your ChatGPT export (unzip here, then rename folder to export)
│   ├── conversations.json
│   ├── chat.html
│   ├── dalle-generations/
│   └── user-<your-id>/
└── app/                 ← cd here to run the project
    ├── package.json
    ├── src/
    └── ...
```

---

## 1. Export your data from ChatGPT

1. In the ChatGPT app: **Settings → Data controls → Export data**.
2. Request the export and **wait for the email** from OpenAI (often a few minutes to an hour).
3. Download the ZIP from the link in the email.

---

## 2. Unzip and place the export folder

1. **Unzip** the downloaded file.
2. **Move** the unzipped folder into the **project root** (the repo root, not inside `app/`).
3. **Rename the folder to `export`**. ChatGPT’s ZIP does not use that name — the app expects the folder to be called `export`, so you must rename it.

You should end up with `export/` and `app/` as siblings at the project root. The app looks for `../export` when you run from `app/`.

**Expected structure inside `export/`:**

- **`conversations.json`** — Full chat history (used for "See all chats"). The app extracts from this; do not open the whole file in an editor.
- **`chat.html`** — Single HTML file of all chats, as provided by ChatGPT.
- **`dalle-generations/`** — Folder of Dalle-generated images.
- **`user-<your-user-id>/`** — Folder of images/files you uploaded (e.g. `user-cRQiki29epsAtbg5Y5uNpJ85`).
- **Root-level files** — Other files (e.g. `file_...-sanitized.jpg`, screenshots) that lived at the top level of the export.

So: one JSON for chats, one HTML for the official "all in one" view, plus folders and files that the app groups as Dalle, user, and root.

---

## 3. Install and run setup

From the **project root**, go into the app, then install and run setup:

```bash
cd app
npm i
npm run setup
```

`npm run setup` runs:

- **extract** — Reads `conversations.json` in a stream, writes one JSON per chat under `public/data/chats/MM-YYYY/` and builds `public/data/manifest.json`.
- **setup-files** — Copies files from `export/` into `public/data/files/` (dalle / user / root) and writes `public/data/files-manifest.json`.
- **assign-categories** — Assigns categories to each chat from keyword matching and writes `public/data/category-assignments.json` (see **Categories** below).

If your export is not at the default path, you can run the scripts with a custom path:

```bash
node scripts/extract-chats.js /path/to/conversations.json
# Then run setup-files (it still uses ../export by default, or you can change the script).
```

---

## Categories

Chats get auto-tagged into categories (Code, Gaming, History, etc.) so you can filter in the Chats view and see badges on each thread.

**Editing categories:** `public/data/categories.json` holds the category list. Each entry has `id`, `name`, and `keywords` (array of strings). You can edit this file to add categories, rename them, or change keywords; the assign script reads it when you run it. If the file is missing, the script creates it from built-in defaults.

**How scoring works:** For each conversation, the script builds searchable text (title + user and assistant message bodies only). It counts **whole-word** matches for each category's keywords (e.g. "code" matches the word "code" but not "decode"). Each category gets a score = sum of those counts. A category is only assigned if its score is at least **MIN_CATEGORY_SCORE**, and at most **MAX_CATEGORIES_PER_CHAT** categories are kept (highest scores first). If none qualify, the chat gets "Misc".

**Tweaking thresholds:** In `scripts/assign-categories.js`, at the top you'll find:

- **MIN_CATEGORY_SCORE** (default `15`) — Raise it to require more keyword hits before a category is applied (fewer, more confident tags). Lower it to allow weaker matches.
- **MAX_CATEGORIES_PER_CHAT** (default `3`) — Max number of categories per chat.

After changing `categories.json` or these constants, re-run `npm run assign-categories` to regenerate `public/data/category-assignments.json`. In the app you can also add or remove categories per chat from the thread detail view (badge **+** and **×**).

---

## 4. Run the app and explore

From the **project root**:

```bash
cd app
npm run dev
```

Open the URL (e.g. http://localhost:5173):

- **Dashboard** — Total chats, total files, links to "See all chats" and "See all files".
- **See all chats** — Tree by year/month, click a chat to read it (with markdown and citation popovers).
- **Files** — Tabs: Dalle / User / Root; grid of thumbnails; click to open the file.

---

## Build for production

```bash
cd app
npm run build
npm run preview
```

---

## Why are files in three places (Dalle, user, root)?

ChatGPT's export mirrors how it stores things:

- **Dalle** — Outputs from Dalle image generation live in **`dalle-generations/`**. So "Dalle" in the app = that folder.
- **User** — Files you upload (screenshots, docs, etc.) are stored per account in **`user-<user-id>/`**. So "User" = everything inside your `user-...` folder.
- **Root** — Some files end up at the **top level** of the export (e.g. attachments or older uploads that don't go into a user folder). So "Root" = files in `export/` that are not in `dalle-generations/` or `user-*/`.

The app groups by these three sources so you can browse "my uploads" vs "Dalle images" vs "other export files" without changing ChatGPT's folder layout.
