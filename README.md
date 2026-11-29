# ChatSaver: ChatGPT to PDF, Markdown & more

A Chrome extension that saves your ChatGPT conversations as **PDF**, Markdown, HTML, Text or JSON.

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

## Install (Load unpacked)

1. Download this repo: **Code → Download ZIP** and unzip it, or `git clone` it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the **`extension`** folder inside the repo.
4. Open (or reload) a chat on [chatgpt.com](https://chatgpt.com).

The built files in `extension/dist` are committed, so you don't need to build anything.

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
