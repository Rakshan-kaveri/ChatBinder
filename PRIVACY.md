# ChatBinder Privacy Policy

_Last updated: 2 December 2026 (version 2.2.0)_

ChatBinder is a browser extension that saves your ChatGPT, Claude, Google Gemini and DeepSeek conversations as PDF, Word, Markdown, HTML, Text, JSON or PNG files, and saves code blocks from AI replies as source files. This policy explains what the extension does with your data.

## The short version

ChatBinder does **not** collect, sell or send your data to anyone. Everything happens inside your own browser, and only when you click Export or a code block's Download button.

## What the extension accesses, and why

- **The ChatGPT conversation you have open** (on `chatgpt.com` or `chat.openai.com`). When you export, ChatBinder reads that conversation from ChatGPT's own website, using your existing signed-in session, so it can build the file you asked for. This includes the text and images in that conversation.
- **The Claude, Gemini or DeepSeek conversation you have open** (on `claude.ai`, `gemini.google.com` or `chat.deepseek.com`). When you export, ChatBinder reads the chat from the page you are viewing, including its text and images.
- **Code blocks on the page.** On ChatGPT and Claude, ChatBinder adds a Download button to each code block in an AI reply. It reads a block's text only to save that block as a file when you click its button.
- **Images from your Gemini chat on Google's image servers** (`*.googleusercontent.com`). Uploaded and generated Gemini images are served from there. ChatBinder downloads only the images in the chat you are exporting, so it can put them inside the file. To do that it reads where Google redirects those image links (read-only; nothing is blocked, changed or recorded beyond the current browser session).
- **Nothing else.** ChatBinder only runs on the five sites listed above (chatgpt.com, chat.openai.com, claude.ai, gemini.google.com, chat.deepseek.com). It does not read other websites, your browsing history, passwords or other tabs.

In Chrome Web Store terms, the extension handles **website content** and **personal communications** (your chats), but only on your device, only for the export you ask for.

## What is stored, and where

- **Settings** (file name format, PDF options, which parts to include, and so on). ChatGPT settings are saved in your browser's local storage for chatgpt.com. Claude, Gemini and DeepSeek settings (one set per site) are saved with Chrome's extension storage (`chrome.storage.sync`), which Chrome may sync between your own signed-in browsers.
- **Image cache (ChatGPT).** Images from your ChatGPT chats are cached in your browser (IndexedDB) for up to 30 days so repeat exports are faster.
- **Redirect list (Gemini).** The image redirect addresses mentioned above are kept in Chrome's session storage, which is cleared when the browser closes.
- **Your export files and code files** are saved to your computer through your browser's normal download or print dialog.

All of this stays on your device. You can clear it by clearing site data for chatgpt.com, or by removing the extension.

## What is sent over the network

ChatBinder only talks to the services you are already using: ChatGPT's servers (to read the conversation you are exporting and its images) and Google's image servers (for Gemini images). On Claude and DeepSeek it reads only the page you have open and sends nothing anywhere. Word files are built in your browser. It has **no** servers of its own and uses **no** analytics, tracking, advertising or third-party services. No remote code is loaded.

## Sharing and use

- We do not sell, share or transfer your data to anyone.
- Your data is used only to create the export you request, never for advertising, profiling or credit decisions.
- The use of information received by the extension complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Children

ChatBinder is not directed at children and does not knowingly collect information from anyone.

## Changes

If this policy changes, the updated version will be published at this page with a new date.

## Contact

Questions or concerns: open an issue at <https://github.com/Rakshan-kaveri/ChatBinder/issues>.

_ChatBinder is an independent open-source project. It is not affiliated with, endorsed by or sponsored by OpenAI, Anthropic, Google or DeepSeek. ChatGPT is a trademark of OpenAI. Claude is a trademark of Anthropic. Gemini is a trademark of Google LLC. DeepSeek is a trademark of its owner._
