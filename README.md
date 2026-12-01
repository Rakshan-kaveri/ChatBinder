# ChatSaver: ChatGPT to PDF, Markdown & more

A Chrome extension that saves your ChatGPT conversations as **PDF**, Markdown, HTML, Text or JSON.

**[⬇️ Download ChatSaver.zip](https://github.com/Rakshan-kaveri/GPT-CHATSAVER/raw/main/download/ChatSaver.zip)** · [How to install](#install-in-chrome-about-2-minutes)

- **Unlimited.** No daily quota, no trial counter, no account.
- **Feels like part of ChatGPT:** an **Export** button sits next to **Share** in the top bar, with a ChatGPT-style menu and side panel in light and dark.
- **Pick exactly what goes in:** choose messages in the side panel, and for each one switch **Prompt**, **Reply** and **Images** on or off. **Include** switches do the same for every message at once.
- **Auto-scan:** the panel picks up new replies once they finish and reloads when you switch chats, so you never have to press refresh.
- **Images included:** uploaded photos, AI-generated images and code-interpreter charts go into the PDF. The panel shows thumbnails, with an **AI** badge on generated ones.
- **Good-looking PDFs:** math (KaTeX), syntax-highlighted code, tables, and Hindi/CJK/emoji text.
- **No ads or paywall.** Everything runs in your browser and nothing is sent to any server.

| Export menu (next to Share) | Select messages (dark) | Select messages (light) | PDF with images |
|---|---|---|---|
| ![Export menu](docs/menu.png) | ![Selector panel, dark](docs/selector-dark.png) | ![Selector panel](docs/selector.png) | ![Sample PDF](docs/sample-pdf.png) |

## Install in Chrome (about 2 minutes)

ChatSaver isn't on the Chrome Web Store yet, so you add it yourself. It's free, and you don't need to build anything.

### ⬇️ [Download ChatSaver.zip](https://github.com/Rakshan-kaveri/GPT-CHATSAVER/raw/main/download/ChatSaver.zip)

**1. Unzip the file.** Right-click **ChatSaver.zip** and choose **Extract All…** (Windows), or double-click it (Mac). You get a folder called **ChatSaver**. Keep it somewhere you won't delete by accident, such as `Documents`, because Chrome loads the extension from this folder every time it starts.

**2. Open the extensions page.** Type `chrome://extensions` in the address bar and press Enter. Then turn on **Developer mode** in the top-right corner.

![Turn on Developer mode](docs/install/install-1-developer-mode.png)

**3. Click Load unpacked** and select the **ChatSaver** folder from step 1. Pick the folder that has `manifest.json` directly inside it.

![Click Load unpacked](docs/install/install-2-load-unpacked.png)

**4. Done.** ChatSaver now appears in your extensions list.

![ChatSaver installed](docs/install/install-3-installed.png)

Optionally, pin it to the toolbar: click the puzzle-piece icon 🧩 next to the address bar, then the pin 📌 next to ChatSaver.

**5. Use it.** Open a chat on [chatgpt.com](https://chatgpt.com), or reload the tab if it was already open. Click **Export**, next to **Share** at the top right.

![Export button next to Share](docs/install/install-4-export-button.png)

### Other browsers

The same steps work in **Microsoft Edge** (`edge://extensions`; Developer mode is in the left sidebar), **Brave** (`brave://extensions`) and other Chromium browsers.

### Updating to a new version

1. Download the latest **ChatSaver.zip** from the link above.
2. Unzip it and replace the contents of your old **ChatSaver** folder with the new files.
3. On `chrome://extensions`, click the reload icon ↻ on the ChatSaver card, then reload your ChatGPT tab.

Your settings are kept.

### Troubleshooting

| Problem | Fix |
|---|---|
| **"Manifest file is missing or unreadable"** | You selected the wrong folder. Choose the folder that contains `manifest.json` directly, not a folder one level above it. |
| **No Export button in ChatGPT** | Reload the ChatGPT tab after installing. Also check that ChatSaver is switched on in `chrome://extensions`. |
| **The extension disappeared** | The **ChatSaver** folder was moved or deleted. Put it back, or load it again from its new location. |
| **Chrome warns about developer mode extensions** | This is normal for extensions added with Load unpacked. Keep developer mode on, or ChatSaver gets switched off. |
| **PDF opens a print window** | That's expected. Set **Destination** to **Save as PDF** and click **Save**. Chrome remembers the choice. |

For developers: you can also `git clone` this repo and load the **`extension`** folder directly. The built files in `extension/dist` are committed.

## How to use

- **Export** (top bar, next to Share) opens a menu with:
  - **Select messages…**: opens the side panel. Tick the turns you want, pick PDF / Markdown / HTML / Text / JSON, and press **Export**. Shift+Click selects a range, and clicking a message expands its preview.
  - **Prompt / Reply / Images** (under each message): leave out your question, ChatGPT's answer or the pictures for that message only. For example, turn off Prompt to keep just the answer, or turn off Images to keep only the text.
  - **Include: Prompts · Replies · Images** (top of the panel): set a part for every message at once. One-click exports from the menu follow these too, so with Prompts off, **Download PDF** gives you only ChatGPT's answers.
  - **Auto-scan** (switch in the panel): new replies are added after they finish, and the panel follows you when you switch chats.
  - **Download PDF**, **Markdown**, **HTML**, **JSON** and **Copy as text** export the whole chat in one click.
  - **Export settings**.
- If a ChatGPT layout has no room in the top bar, a small **Export** button appears at the top right instead.
- **Sidebar → Export**: the original full menu (Screenshot, Export All, and more).
- **Toolbar icon**: the same actions from the extension popup.

PDFs open in a print tab. Set the destination to **Save as PDF** once; Chrome remembers it after that. The file is named after the chat, using your file-name format.

### PDF settings

Open them from ⚙ in the panel, or from **Export → Setting**:

- page format (A4 / Letter / Legal / A3 / A5), margins, font and font size
- include or leave out images
- dark mode, page break per prompt, table of contents
- title, date, model name, link and per-message timestamps (each can be turned off)
- role labels with your own names ("You" / "ChatGPT"), remove icons, remove page numbers
- show or hide the fallback Export button, auto-close the print tab

Thinking-process export, sources, file-name format and the other options are in the same dialog.

## Privacy

ChatSaver collects no data. Everything runs in your browser. See [PRIVACY.md](PRIVACY.md).

## Build from source

```bash
pnpm install
pnpm build:extension   # -> extension/dist (content script, print page, KaTeX assets)
pnpm test
```

`pnpm build` still produces the original userscript (`dist/chatgpt.user.js`) for Tampermonkey.

### How it works

- `extension/manifest.json` (MV3) injects the exporter (`extension/dist/content.js`) into chatgpt.com in the page's main world, so it can use ChatGPT's own conversation API.
- `extension/bridge.js` relays messages between the page, the popup and `background.js`.
- PDF export (`src/exporter/pdf.ts`) builds print-ready HTML. `extension/print.html` then renders the math and code highlighting and opens Chrome's print dialog.
- Message selection (`src/utils/selection.ts`) filters what every exporter sees.

## Credits & license

Built on **[pionxzh/chatgpt-exporter](https://github.com/pionxzh/chatgpt-exporter)** (MIT), which provides the conversation fetching and the Markdown/HTML/JSON/PNG exporters. This project adds the Chrome extension packaging, the PDF exporter, the message selector, PDF settings and the floating export button.

MIT License. See [LICENSE](LICENSE). Not affiliated with OpenAI.
