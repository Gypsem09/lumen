# Lumen

![Lumen logo](Lumen/icons/lumen-128.png)

Lumen is an AI side panel for your browser. Ask questions about a page, use voice commands, attach screenshots and files, and search YouTube using video titles and thumbnails.

**Tested in Brave on Windows.** It may also work in other Chromium browsers, such as Chrome and Edge. Those browsers have not been tested with this release.

## Get started

1. [Download the v1.2.2 prerelease ZIP](https://github.com/Gypsem09/lumen/releases/download/v1.2.2/lumen-v1.2.2-source.zip) and extract it.
2. In Brave, open `brave://extensions`, turn on **Developer mode**, then choose **Load unpacked** and select the extracted `Lumen` folder.
3. Follow the [Windows setup guide](SETUP.md#install-on-windows) to install Google Antigravity, register the helper, and sign in.

## Updating without losing data

Lumen saves your chats, model preferences, automatic screen capture setting, Drive Picker URL, and visual search permissions in your browser profile (`chrome.storage.local`).

1. **Do not** click **Remove** on the existing extension in `brave://extensions` (removing it deletes your saved chats and settings, and loading a different folder can change the extension ID).
2. Download and extract the new release ZIP, then copy its `Lumen` files **into the exact same folder** you originally loaded (replacing the old files).
3. Open `brave://extensions`, find **Lumen**, and click the **Reload (↻)** button.

*(If you update from a packaged/store build with the same extension ID, your data is preserved automatically.)*

## How to use Lumen

| Mode | What it does | Try saying |
| --- | --- | --- |
| **Chat** | Ask a question, summarize a page, or discuss an attached file. Turn on **This tab** when your question depends on the current page. | “Summarize this page in three bullets.” |
| **Task** | Ask Lumen to act in the browser, such as opening a site, searching, scrolling, or starting Auto Browse from a New Tab. Some actions need approval. | “Open gmaps and find good places to hangout with friends.” |
| **Voice** | Click the microphone button to speak a command, question, or URL request using your mic. | “Open the website shown in the video.” |
| **Quiz Auto Browse** | Select answers and advance through supported quizzes. Use **Stop** to interrupt. Lumen pauses before final submission or results. | “Solve this quiz.” |
| **Search Google** | Choose **+ → Search Google** to open search results in Brave. | “Brave keyboard shortcuts” |

**This tab** shares text from the current page with your message. Use **Chat + This tab** for questions about what you’re browsing. To share a specific area as an image, use **Select from screen**. **Automatic screen context** is a separate setting under **Account**.

Type **`ans`** to get quiz answers in chat, with scrolling when needed. Use **“Solve this quiz”** when you want Lumen to select answers on the page.

## Good to know

- **Google Drive is ready to open.** Choose **+ → Add from Google Drive → Open Google Picker**, then choose your Google account and select files. You can also upload local files. See [Drive Picker help](SETUP.md#google-drive-picker).
- **Model access depends on your Google account and Antigravity.** A Gemini subscription alone does not guarantee access to every model.
- **Chats are saved in your browser profile.** Lumen sends prompts, selected attachments, and shared tab context to Google when you ask. See [data and privacy](SETUP.md#data-and-privacy).

[Setup and troubleshooting](SETUP.md) · [Release notes](RELEASE-NOTES.md) · [Verification](VERIFICATION.md)
