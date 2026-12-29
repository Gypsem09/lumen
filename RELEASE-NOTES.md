# Lumen v1.2.3 source preview

## What's new

- **Ask follow-ups on selected text:** Highlight any section of a Lumen reply to show the floating **↪ Ask Lumen** pill and quote that excerpt directly into your next question.
- **Copy & edit prompts:** Copy any sent prompt with one click, or click **Edit** to load it back into the composer and resend from that turn onward.
- **Per-tab chats:** Opening a new tab starts a fresh chat in Lumen, and switching back to an earlier tab automatically restores that tab's conversation.
- **Update guide:** Documented how to update unpacked installs without losing `chrome.storage.local` data in `README.md`.

## Previous v1.2.2 highlights

- **Voice commands:** Added a microphone button (`#mic`) in the composer to capture speech, auto-stop on silence, transcribe with Gemini, and run commands hands-free (with a fallback tab for side-panel mic permission).
- **Open websites from screen or video:** Saying `"Open the website shown in the video"` (or on screen) now works directly in both Chat and Task modes without needing a manual screen snip.
- **Auto Browse & routing improvements:** Auto Browse can now start directly from a New Tab or non-web page, `gmaps` routes to Google Maps, and YouTube section commands (`yt history`, `subscriptions`, `shorts`, `liked videos`, `watch later`) open directly.
- **Faster snips & UI polish:** Parallelized snip image encoding with `quickMatch: true`, and fixed model picker popover alignment in the composer row.

## Previous v1.2.1 highlights

- The Drive Picker uses the official hosted URL by default. Sign in and select files without setting up Google Cloud or hosting a Picker.
- This release has a fixed extension ID. Existing users may need to register that ID with the helper again. Older chats remain with the prior installation.

- Quiz Auto Browse selects and verifies answers, supports multiple questions on Google Forms, and can work through supported embedded Riddle quizzes.
- Use Stop to interrupt. Lumen pauses before final submission or results and does not request browsing-history access.
- Quiz flow was verified with simulated tests. Live Brave coverage is still limited.

First public GitHub prerelease for Lumen on Windows and Brave.

- Side-panel chat with Google Antigravity, a model picker, and local conversation history.
- Optional browser context, screenshots, screen snips, tab audio, and bounded browser tasks.
- Optional self-hosted Google Drive Picker, with filters and PDF text attachments.
- Source build and current-user registration scripts for the Windows helper.

## License recommendation

MIT is recommended for the owner's original Lumen code if broad reuse with a copyright-and-license notice is desired. No license has been selected or granted for that code. Public availability does not grant a license for the original code. Bundled components keep their existing licenses.

## Known limitations

Requires Windows and a compatible authenticated Antigravity CLI for chat. Drive requires a separate OAuth and Picker deployment. PDF import reads selectable text. Live integration checks are listed in VERIFICATION.md.


## Verification

A fresh Brave profile reached the compiled helper with the documented registry fallback. A mocked Drive selection attached PDF text without opening a viewer tab. Live Google sign-in, a real Drive selection with a separately configured Picker, and a model answer about that PDF still require manual testing.

The ZIP contains the unpacked extension source. Extract it, then select the Lumen folder in Brave. Windows helper compilation and registration are required for chat.