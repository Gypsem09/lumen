# Lumen

![Lumen logo](Lumen/icons/lumen-128.png)

Lumen is an AI side panel for your browser. Ask questions about a page, attach screenshots and files, and search YouTube using video titles and thumbnails.

**Tested in Brave on Windows.** It may also work in other Chromium browsers, such as Chrome and Edge. Those browsers have not been tested with this release.

## Get started

1. [Download and run Lumen Setup for Windows](https://github.com/Gypsem09/lumen/releases/download/v1.2.1/lumen-v1.2.1-windows-setup.exe). It installs the files and registers the helper for your Windows account.
2. In Brave, turn on **Developer mode**, choose **Load unpacked**, and paste the folder path copied by Lumen Setup.
3. Install the [Google Antigravity CLI](https://antigravity.google/) if needed, then open Lumen and sign in.

See the [setup guide](SETUP.md#install-on-windows) for details or use the [source ZIP](https://github.com/Gypsem09/lumen/releases/download/v1.2.1/lumen-v1.2.1-source.zip) for manual installation.

## How to use Lumen

| Mode | What it does | Try saying |
| --- | --- | --- |
| **Chat** | Ask a question, summarize a page, or discuss an attached file. Turn on **This tab** when your question depends on the current page. | “Summarize this page in three bullets.” |
| **Task** | Ask Lumen to act in the browser, such as opening a site, searching, or scrolling. Some actions need approval. | “Scroll until you find a YouTube video related to RDR2.” |
| **Quiz Auto Browse** | Select answers and advance through supported quizzes. Use **Stop** to interrupt. Lumen pauses before final submission or results. | “Solve this quiz.” |
| **Search Google** | Choose **+ → Search Google** to open search results in Brave. | “Brave keyboard shortcuts” |

**This tab** shares text from the current page with your message. Use **Chat + This tab** for questions about what you’re browsing. To share a specific area as an image, use **Select from screen**. **Automatic screen context** is a separate setting under **Account**.

Type **`ans`** to get quiz answers in chat, with scrolling when needed. Use **“Solve this quiz”** when you want Lumen to select answers on the page.

## Good to know

- **Google Drive is ready to open.** Choose **+ → Add from Google Drive → Open Google Picker**, then choose your Google account and select files. You can also upload local files. See [Drive Picker help](SETUP.md#google-drive-picker).
- **Model access depends on your Google account and Antigravity.** A Gemini subscription alone does not guarantee access to every model.
- **Chats are saved in your browser profile.** Lumen sends prompts, selected attachments, and shared tab context to Google when you ask. See [data and privacy](SETUP.md#data-and-privacy).

[Setup and troubleshooting](SETUP.md) · [Release notes](RELEASE-NOTES.md) · [Verification](VERIFICATION.md)
