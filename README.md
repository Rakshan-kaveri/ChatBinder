# ChatBinder: Save AI chats as PDF, Word, Markdown & more

One browser extension that saves your **ChatGPT**, **Claude**, **Google Gemini** and **DeepSeek** chats as **PDF**, **Word (.docx)**, Markdown, HTML, Text, JSON or PNG, and downloads any code block in a reply as a ready-to-run source file.

**[Get ChatBinder on the Chrome Web Store](https://chromewebstore.google.com/detail/picnppadgkhebdkohmmoljampbeckmec)**

Or install it manually: [⬇️ Download ChatBinder.zip](https://github.com/Rakshan-kaveri/ChatBinder/raw/main/download/ChatBinder.zip) · [How to install](#install-manually-about-2-minutes)

| Works on | Where the button is |
|---|---|
| **ChatGPT** (chatgpt.com, chat.openai.com) | **Export** next to **Share** in the top bar |
| **Claude** (claude.ai) | **Export** next to **Share** in the chat header |
| **Gemini** (gemini.google.com) | **Export** in Gemini's top bar, next to the ⋮ menu |
| **DeepSeek** (chat.deepseek.com) | Floating **Export** button at the top right |

- **Unlimited and free.** No daily quota, no trial counter, no account.
- **Word export (.docx):** a real Word document that opens in Microsoft Word and LibreOffice, with the same messages, order and page settings as the PDF. Code stays in a monospace box with its indentation; headings, lists, links and tables are kept.
- **Download code as a file:** every code block in an AI reply gets a **Download .java / .py / .c …** button beside its Copy button on ChatGPT and Claude. One click saves just that block, ready to open in your IDE and run (see [Code downloads](#code-downloads)). Gemini and DeepSeek have their own download button, so ChatBinder leaves those alone.
- **Feels like part of each site:** the Export button, menu and side panel follow each site's look, in light and dark.
- **Pick exactly what goes in:** choose messages in the side panel, and switch **Prompt**, **Reply** and **Images** on or off for each one. **Include** switches do the same for every message at once.
- **Auto-scan:** the panel picks up new replies once they finish and reloads when you switch chats.
- **Images included:** uploaded photos, AI-generated images and charts go into the PDF, with thumbnails in the panel.
- **Good-looking PDFs:** math (KaTeX), syntax-highlighted code, tables, thinking process, sources, and Hindi/Kannada/CJK/emoji text.
- **Private:** everything runs in your browser and nothing is sent to any server of ours. See [PRIVACY.md](PRIVACY.md).

![Download .java beside Copy on a ChatGPT code block](docs/code-download.png)

| Export menu (Claude) | Select messages (ChatGPT) | Word export | PDF with images |
|---|---|---|---|
| ![Export menu](docs/menu.png) | ![Selector panel](docs/selector.png) | ![Word document](docs/word-export.png) | ![Sample PDF](docs/sample-pdf.png) |

## Install from the Chrome Web Store

The easiest way: open **[ChatBinder on the Chrome Web Store](https://chromewebstore.google.com/detail/picnppadgkhebdkohmmoljampbeckmec)** and click **Add to Chrome**. It updates automatically. This works in Chrome, Edge, Brave and other Chromium browsers.

## Install manually (about 2 minutes)

If you'd rather not use the store, you can add it yourself. It's free, and you don't need to build anything.

### ⬇️ [Download ChatBinder.zip](https://github.com/Rakshan-kaveri/ChatBinder/raw/main/download/ChatBinder.zip)

**1. Unzip the file.** Right-click **ChatBinder.zip** and choose **Extract All…** (Windows), or double-click it (Mac). You get a folder called **ChatBinder**. Keep it somewhere you won't delete by accident, such as `Documents`, because Chrome loads the extension from this folder every time it starts.

**2. Open the extensions page.** Type `chrome://extensions` in the address bar and press Enter. Then turn on **Developer mode** in the top-right corner.

![Turn on Developer mode](docs/install/install-1-developer-mode.png)

**3. Click Load unpacked** and select the **ChatBinder** folder from step 1. Pick the folder that has `manifest.json` directly inside it.

![Click Load unpacked](docs/install/install-2-load-unpacked.png)

**4. Done.** ChatBinder now appears in your extensions list.

![ChatBinder installed](docs/install/install-3-installed.png)

Optionally, pin it to the toolbar: click the puzzle-piece icon 🧩 next to the address bar, then the pin 📌 next to ChatBinder.

**5. Use it.** Open a chat on [chatgpt.com](https://chatgpt.com) or [gemini.google.com](https://gemini.google.com), or reload the tab if it was already open. Click **Export** in the top bar (next to **Share** in ChatGPT).

![Export button next to Share](docs/install/install-4-export-button.png)

### Other browsers

The same steps work in **Microsoft Edge** (`edge://extensions`; Developer mode is in the left sidebar), **Brave** (`brave://extensions`) and other Chromium browsers.

### Updating to a new version

1. Download the latest **ChatBinder.zip** from the link above.
2. Unzip it and replace the contents of your old **ChatBinder** folder with the new files.
3. On `chrome://extensions`, click the reload icon ↻ on the ChatBinder card, then reload your chat tabs.

Your settings are kept.

### Troubleshooting

| Problem | Fix |
|---|---|
| **"Manifest file is missing or unreadable"** | You selected the wrong folder. Choose the folder that contains `manifest.json` directly, not a folder one level above it. |
| **No Export button** | Reload the ChatGPT, Claude, Gemini or DeepSeek tab after installing. Also check that ChatBinder is switched on in `chrome://extensions`. |
| **Two Download buttons on a code block** | Two copies of ChatBinder are switched on (for example the store version and a manual one). Keep one. |
| **The extension disappeared** | The **ChatBinder** folder was moved or deleted. Put it back, or load it again from its new location. |
| **Chrome warns about developer mode extensions** | This is normal for extensions added with Load unpacked. Keep developer mode on, or ChatBinder gets switched off. |
| **PDF opens a print window** | That's expected. Set **Destination** to **Save as PDF** and click **Save**. Chrome remembers the choice. |

For developers: you can also `git clone` this repo and load the **`extension`** folder directly. The built files in `extension/dist` are committed, and the Gemini / Claude / DeepSeek part (`extension/gemini`) needs no build.

## How to use

Click **Export** in the top bar of a chat. The menu has:

- **Select messages…** opens the side panel:
  - tick the turns you want (Shift+Click selects a range; click a message to preview it)
  - switch **Prompt / Reply / Images** on or off for a single message
  - **Include: Prompts · Replies · Images** sets a part for every message at once. One-click exports follow it too, so with Prompts off, **Download PDF** gives you only the AI's answers
  - **Auto-scan** keeps the list up to date
  - pick a format and press **Export**
- **One-click exports** of the whole chat: Download PDF, Word (.docx), Markdown, HTML, JSON and Copy as text. Claude, Gemini and DeepSeek also have Plain text and Screenshot (PNG); ChatGPT's sidebar **Export** menu adds Screenshot and Export All.
- **Export settings.**

The **toolbar icon** opens the same actions for whichever site is open.

PDFs open in a print tab. Set the destination to **Save as PDF** once; Chrome remembers it after that. Word files download straight away. Files are named after the chat.

### Code downloads

On ChatGPT and Claude, each code block in a reply has a **Download .ext** button beside **Copy** (on Claude it shows when you hover the block, like Copy). One click saves that block only:

- **Exact code:** indentation, blank lines, quotes, backslashes and `< > &` are kept; language labels, line numbers and button text are left out. The file ends with a newline.
- **Languages:** C (`.c`), C++ (`.cpp`), Java (`.java`), JavaScript (`.js`), TypeScript (`.ts`), Python (`.py`), HTML, CSS, JSON, SQL, shell (`.sh`) and more. Labels like `js`, `py` and `c++` are understood.
- **File names:** a name the reply gives the block (`server.js`) is used. Java files are named after the public class (`public class HelloWorld` → `HelloWorld.java`). Otherwise `main.c`, `main.cpp`, `script.py`, `script.js`…; two unnamed blocks of one reply get `script.py` and `script-2.py`.
- **Unclear language:** a block without a label is only typed when the code leaves no doubt (`#!/bin/bash`, `#include <iostream>`, a Java `main`); otherwise it downloads as `.txt`.
- **Streaming:** while a reply is still being written its buttons are greyed out, and they turn on when it finishes.

Gemini and DeepSeek already have a download button on each code block, so ChatBinder does not add one there.

### Settings

Open them from ⚙ in the panel or **Export → Export settings**. Each site keeps its own settings:

- **PDF & Word page:** page size (A4 / Letter / Legal / A3 / A5), margins, font and size, dark mode (PDF only), include images, page break per prompt, table of contents, page numbers
- **Header:** chat title, plus optional date, model name, chat link and message timestamps (off by default)
- **Messages:** role labels with your own names, remove icons
- **General:** file-name format, thinking process, sources, metadata, images in Markdown/JSON
- **Behaviour:** fallback Export button, auto-close the print tab

## Privacy

ChatBinder collects no data. Everything runs in your browser. See [PRIVACY.md](PRIVACY.md).

## Build from source

```bash
pnpm install
pnpm build:extension   # ChatGPT part, Word export and code buttons -> extension/dist
pnpm test              # unit tests (vitest): ChatGPT, Word writer, code file names and buttons
pnpm test:gemini       # Gemini, Claude and DeepSeek checks (jsdom, site-shaped pages)
pnpm zip               # packs extension/ into ChatBinder.zip for the stores
```

### Project layout

| Path | What it is |
|---|---|
| `extension/manifest.json` | One Manifest V3 extension for all four sites |
| `extension/background.js` | Shared service worker: print jobs for every site, Gemini image downloads |
| `extension/popup.*` | Toolbar popup; shows the actions for the open site |
| `src/` → `extension/dist/` | ChatGPT part (TypeScript + Preact), built by Vite. Reads chats from ChatGPT's own conversation API |
| `extension/bridge.js`, `extension/print.*` | ChatGPT messaging bridge and PDF print page |
| `extension/gemini/` | Gemini, Claude and DeepSeek part (plain JavaScript, no build). Reads the open chat from the page; `src/site.js` picks the site and `src/sites/*.js` hold the Claude and DeepSeek specifics |
| `extension/gemini/print.*` | PDF/PNG print page for those sites |
| `src/docx/` → `extension/dist/docx.js` | Word (.docx) writer shared by every site |
| `src/codefiles/` → `extension/dist/code-buttons.js` | Code block download buttons: language and file-name rules, per-site placement |
| `tests/`, `tests/gemini/`, `tests/sites/` | Tests for each part |

Permissions: `storage` (settings for Gemini, Claude and DeepSeek), `webRequest` and access to `*.googleusercontent.com` (to download images from Gemini chats; read-only), access to `gemini.google.com`. Content scripts run only on chatgpt.com, chat.openai.com, claude.ai, gemini.google.com and chat.deepseek.com. Everything is processed locally.

## Credits & license

The ChatGPT part is built on **[pionxzh/chatgpt-exporter](https://github.com/pionxzh/chatgpt-exporter)** (MIT). Bundled libraries and their licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

MIT License. See [LICENSE](LICENSE).

ChatBinder is an independent project, not affiliated with, endorsed by or sponsored by OpenAI, Anthropic, Google or DeepSeek. ChatGPT is a trademark of OpenAI; Claude is a trademark of Anthropic; Gemini is a trademark of Google LLC; DeepSeek is a trademark of its owner.
