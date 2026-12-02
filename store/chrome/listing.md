# Chrome Web Store: submission text

Copy each field into the Chrome Web Store Developer Dashboard (https://chrome.google.com/webstore/devconsole). The name and short summary come from `extension/manifest.json` automatically.

## Package

Upload `download/ChatBinder.zip` (version 2.2.0, manifest at the top level of the zip).

## Store listing tab

**Name (from manifest):** ChatBinder - Save AI Chats as PDF, Word & Markdown

**Summary (from manifest, 132 max):** Save ChatGPT, Claude, Gemini & DeepSeek chats as PDF, Word, Markdown or HTML, and download code blocks as files. Free.

**Category:** Productivity → Tools (or "Workflow & Planning" if Tools isn't offered)

**Language:** English

**Description** (2.2.0 was first rejected for "keyword spam" over a line listing every export format. Keep format names out of lists; name only PDF and Word.)

```
ChatBinder saves your AI chats as clean PDF or Word files, and turns code from a reply into a file you can run. It is free, has no limits and needs no account.

It works on ChatGPT, Claude, Gemini and DeepSeek. Open a chat, click Export and choose how you want to save it.

What it does
• Saves the whole chat in one click, or only the messages you pick
• Lets you leave out prompts, replies or images for any message
• Adds a download button to code blocks on ChatGPT and Claude, so a Java program saves as HelloWorld.java
• Keeps math, tables, code and images looking right
• Lets you choose page size, font and other layout options

Privacy
Everything happens in your browser. ChatBinder has no servers, no ads and no tracking. The source code is on GitHub: github.com/Rakshan-kaveri/ChatBinder

Not affiliated with OpenAI, Anthropic, Google or DeepSeek.
```

**Images**

| Field | File | Size |
|---|---|---|
| Store icon | `store/chrome/store-icon-128.png` | 128 × 128 |
| Screenshots (in this order) | `screenshot-1-code-download.png`, `screenshot-2-claude-menu.png`, `screenshot-3-word-export.png`, `screenshot-4-gemini-menu.png`, `screenshot-5-word-document.png` | 1280 × 800 |
| Small promo tile | `tile-small-440x280.png` | 440 × 280 |
| Marquee promo tile (optional) | `tile-large-1400x560.png` | 1400 × 560 |

**Official URL:** none. **Homepage URL:** https://github.com/Rakshan-kaveri/ChatBinder
**Support URL:** https://github.com/Rakshan-kaveri/ChatBinder/issues

## Privacy practices tab

**Single purpose**

```
Exports the AI chat you have open (ChatGPT, Claude, Gemini or DeepSeek) to a file such as PDF or Word, and saves code blocks from replies as source files.
```

**Permission justifications**

storage:
```
Saves your export settings (file name, PDF/Word options) with chrome.storage.
```

webRequest:
```
Read-only: follows redirects of Gemini image links on *.googleusercontent.com so your chat images can be put in the file. Nothing is blocked or changed.
```

Host permissions (gemini.google.com, *.googleusercontent.com) and content scripts (chatgpt.com, chat.openai.com, claude.ai, gemini.google.com, chat.deepseek.com):
```
Content scripts run only on chatgpt.com, chat.openai.com, claude.ai, gemini.google.com and chat.deepseek.com to add the Export button and read the open chat when you export. *.googleusercontent.com is used only to download images in your Gemini chat. Everything is processed locally.
```

**Are you using remote code?** No, I am not using remote code. All code is bundled in the package. (The HTML export file that a user downloads links to KaTeX and highlight.js on cdnjs for viewing; the extension itself never loads or runs them.)

**Data usage: what user data do you collect?** Tick these two, because the extension handles them on the user's device even though nothing is sent to us. The Chrome Web Store asks for disclosure of locally handled data too:

- ☑ **Personal communications** (the chats the user exports)
- ☑ **Website content** (text and images of the open chat)

Leave all other categories unticked.

**Certify all three:**
- ☑ I do not sell or transfer user data to third parties, outside of the approved use cases
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://github.com/Rakshan-kaveri/ChatBinder/blob/main/PRIVACY.md

## Distribution tab

Visibility: **Public**. Regions: **All regions**. Pricing: **Free**.

## Test instructions (for the reviewer)

```
No account needed for ChatBinder itself; sign in to any of chatgpt.com, claude.ai, gemini.google.com or chat.deepseek.com (free accounts work).

1. Send: "Write a Java HelloWorld program."
2. On ChatGPT or Claude, click "Download .java" next to the code block's Copy button (Claude: hover the block). HelloWorld.java downloads.
3. Click Export (top right) → "Word (.docx)" or "Download PDF".
4. Export → "Select messages…" to pick messages and a format, then Export.
```
