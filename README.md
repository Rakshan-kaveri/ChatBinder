# ChatBinder: Save AI chats as PDF, Markdown & more

One browser extension that saves your **ChatGPT** and **Google Gemini** chats as **PDF**, Markdown, HTML, Text, JSON or PNG.

**[Get ChatBinder on the Chrome Web Store](https://chromewebstore.google.com/detail/picnppadgkhebdkohmmoljampbeckmec)**

Or install it manually: [⬇️ Download ChatBinder.zip](https://github.com/Rakshan-kaveri/ChatBinder/raw/main/download/ChatBinder.zip) · [How to install](#install-manually-about-2-minutes)

| Works on | Where the button is |
|---|---|
| **ChatGPT** (chatgpt.com, chat.openai.com) | **Export** next to **Share** in the top bar |
| **Gemini** (gemini.google.com) | **Export** in Gemini's top bar, next to the ⋮ menu |

- **Unlimited and free.** No daily quota, no trial counter, no account.
- **Feels like part of each site:** the Export button, menu and side panel follow ChatGPT's or Gemini's own look, in light and dark.
- **Pick exactly what goes in:** choose messages in the side panel, and switch **Prompt**, **Reply** and **Images** on or off for each one. **Include** switches do the same for every message at once.
- **Auto-scan:** the panel picks up new replies once they finish and reloads when you switch chats.
- **Images included:** uploaded photos, AI-generated images and charts go into the PDF, with thumbnails in the panel.
- **Good-looking PDFs:** math (KaTeX), syntax-highlighted code, tables, thinking process, sources, and Hindi/Kannada/CJK/emoji text.
- **Private:** everything runs in your browser and nothing is sent to any server of ours. See [PRIVACY.md](PRIVACY.md).

| Export menu (ChatGPT) | Select messages | PDF with images |
|---|---|---|
| ![Export menu](docs/menu.png) | ![Selector panel](docs/selector.png) | ![Sample PDF](docs/sample-pdf.png) |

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
3. On `chrome://extensions`, click the reload icon ↻ on the ChatBinder card, then reload your ChatGPT tab.

Your settings are kept.

### Troubleshooting

| Problem | Fix |
|---|---|
| **"Manifest file is missing or unreadable"** | You selected the wrong folder. Choose the folder that contains `manifest.json` directly, not a folder one level above it. |
| **No Export button** | Reload the ChatGPT or Gemini tab after installing. Also check that ChatBinder is switched on in `chrome://extensions`. |
| **The extension disappeared** | The **ChatBinder** folder was moved or deleted. Put it back, or load it again from its new location. |
| **Chrome warns about developer mode extensions** | This is normal for extensions added with Load unpacked. Keep developer mode on, or ChatBinder gets switched off. |
| **PDF opens a print window** | That's expected. Set **Destination** to **Save as PDF** and click **Save**. Chrome remembers the choice. |

For developers: you can also `git clone` this repo and load the **`extension`** folder directly. The built ChatGPT files in `extension/dist` are committed, and the Gemini part (`extension/gemini`) needs no build.

## How to use

Click **Export** in the top bar of a chat. The menu has:

- **Select messages…** opens the side panel:
  - tick the turns you want (Shift+Click selects a range; click a message to preview it)
  - switch **Prompt / Reply / Images** on or off for a single message
  - **Include: Prompts · Replies · Images** sets a part for every message at once. One-click exports follow it too, so with Prompts off, **Download PDF** gives you only the AI's answers
  - **Auto-scan** keeps the list up to date
  - pick a format and press **Export**
- **One-click exports** of the whole chat: Download PDF, Markdown, HTML, JSON and Copy as text. Gemini also has Plain text and Screenshot (PNG); ChatGPT's sidebar **Export** menu adds Screenshot and Export All.
- **Export settings.**

The **toolbar icon** opens the same actions for whichever site is open.

PDFs open in a print tab. Set the destination to **Save as PDF** once; Chrome remembers it after that. The file is named after the chat.

### Settings

Open them from ⚙ in the panel or **Export → Export settings**. Each site keeps its own settings:

- **PDF page:** page size (A4 / Letter / Legal / A3 / A5), margins, font and size, dark mode, include images, page break per prompt, table of contents, page numbers
- **Header:** chat title, plus optional date, model name, chat link and message timestamps (off by default)
- **Messages:** role labels with your own names, remove icons
- **General:** file-name format, thinking process, sources, metadata, images in Markdown/JSON
- **Behaviour:** fallback Export button, auto-close the print tab

## Privacy

ChatBinder collects no data. Everything runs in your browser. See [PRIVACY.md](PRIVACY.md).

## Build from source

```bash
pnpm install
pnpm build:extension   # ChatGPT part -> extension/dist
pnpm test              # ChatGPT unit tests (vitest)
pnpm test:gemini       # Gemini checks (jsdom, Gemini-shaped page)
pnpm zip               # packs extension/ into ChatBinder.zip for the stores
```

### Project layout

| Path | What it is |
|---|---|
| `extension/manifest.json` | One Manifest V3 extension for both sites |
| `extension/background.js` | Shared service worker: print jobs for both sites, Gemini image downloads |
| `extension/popup.*` | Toolbar popup; shows the actions for the open site |
| `src/` → `extension/dist/` | ChatGPT part (TypeScript + Preact), built by Vite. Reads chats from ChatGPT's own conversation API |
| `extension/bridge.js`, `extension/print.*` | ChatGPT messaging bridge and PDF print page |
| `extension/gemini/` | Gemini part (plain JavaScript, no build). Reads the open chat from the page, since Gemini has no public chat API |
| `extension/gemini/print.*` | Gemini PDF/PNG print page |
| `tests/`, `tests/gemini/` | Tests for each part |

Permissions: `storage` (Gemini settings), `webRequest` and access to `*.googleusercontent.com` (to download images from Gemini chats; read-only), access to `gemini.google.com`. The ChatGPT part needs no extra permissions.

## Credits & license

The ChatGPT part is built on **[pionxzh/chatgpt-exporter](https://github.com/pionxzh/chatgpt-exporter)** (MIT). Bundled libraries and their licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

MIT License. See [LICENSE](LICENSE).

ChatBinder is an independent project, not affiliated with, endorsed by or sponsored by OpenAI or Google. ChatGPT is a trademark of OpenAI; Gemini is a trademark of Google LLC.
