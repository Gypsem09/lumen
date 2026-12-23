# Lumen setup guide

## Install on Windows

Run **Lumen Setup** from the GitHub release. The installer copies Lumen to `%LOCALAPPDATA%\Lumen\Lumen`, registers the helper for your Windows account, and opens Brave's extensions page when Brave is installed in a standard location. Enable **Developer mode**, click **Load unpacked**, and paste the folder path the installer copied. For an existing installation from that folder, click **Reload** instead.

The installer registers the same Lumen-only helper under Brave and the Chrome fallback. It requires no administrator access. The installer is unsigned. The Google Antigravity CLI is a separate prerequisite for AI chat.

### Manual installation from the source ZIP

1. Extract the release to a stable folder. Install current Brave, Windows .NET Framework 4.x, and the official [Google Antigravity CLI](https://antigravity.google/). The helper expects the Windows CLI at `%LOCALAPPDATA%\agy\bin\agy.exe`. Verify with `Test-Path "$env:LOCALAPPDATA\agy\bin\agy.exe"`.
2. Open `brave://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the **Lumen** directory. Copy its 32-character extension ID. Keep the folder in place so its unpacked ID remains stable.
3. Open PowerShell in the extracted release directory. Build and register the Windows helper for your current account:

   ```powershell
   .\scripts\Register-Bridge.ps1 -ExtensionId '<your extension ID>'
   ```

   The script compiles the C# source using the .NET Framework compiler, copies the CLI permissions settings, writes a native messaging manifest limited to your extension ID, and registers the host under Brave's current-user registry key. It needs no administrator access and uses `%LOCALAPPDATA%\LumenReleaseBridge` by default. Use `-BuildOnly` to generate files without registering. On the release test machine, Brave needed the Chrome registry fallback. If Brave cannot resolve the host, rerun with `-UseChromeRegistryFallback` to also register this same host and allowed extension ID under Chrome's current-user key. Restart Brave after registering if needed. [Native messaging reference](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging)
4. Pin the extension and open its panel from a web tab. Open **Account → Sign in with Google** and complete the official Antigravity flow. Return to **Check connection** and send a test message. **Switch Google account** changes the CLI's shared local login for this Windows user.

For a fresh profile, use a separate Brave user data directory or create a new Brave profile, load this release's unpacked folder, and use its displayed extension ID for registration. Native registration and the Antigravity CLI session are per Windows user; a fresh Brave profile does not isolate CLI sign-in.

## Google Drive Picker

Choose **+ → Add from Google Drive → Open Google Picker**, then choose a Google account and select files. The release has the hosted Picker URL already configured. Workspace administrator restrictions may apply.

If you used an earlier unpacked build, the release now has a fixed extension ID. Register that ID with the Windows helper again. Brave stores chats separately for each extension ID, so keep your old installation if you need access to its chats.

### Self-hosting the Picker

The following steps are for maintainers who want to run their own Picker. Set the custom URL under **Advanced: use a different Picker**.

Use your own Google Cloud project and public HTTPS static host. Chat and local uploads work without this setup.

1. Enable **Google Picker API** and **Google Drive API**. Configure Google Auth Platform branding and audience, adding your account as a test user if the OAuth app is in Testing. Add the `https://www.googleapis.com/auth/drive.file` scope.
2. Create a **Web application** OAuth client. Add the exact Picker HTTPS origin to **Authorized JavaScript origins**, without a path or trailing slash. This popup token flow does not need a redirect URI or a client secret.
3. Create a browser API key restricted to **Google Picker API** and the referrers for your Picker site and `https://docs.google.com/*`. Copy `LumenPicker/config.example.js` to `LumenPicker/config.js`. Enter the restricted browser key, OAuth client ID, Cloud **project number**, and `chrome-extension://<your extension ID>` without a trailing slash. The browser key is visible to visitors by design; use the restrictions and keep secrets out of this file.
4. Deploy only `index.html`, `picker.js`, `style.css`, `config.js`, `privacy.html`, and `_headers` from `LumenPicker` at the root of your static site. Netlify processes `_headers`. On other hosts apply equivalent headers. Keep the popup's opener link available; avoid `Cross-Origin-Opener-Policy: same-origin` on the Picker. [Google Picker setup guide](https://developers.google.com/workspace/drive/picker/guides/web-picker)
5. In Lumen, choose **+ → Add from Google Drive → Picker website**, enter your HTTPS URL, and open the Picker. Under **File type**, choose **PDFs**, select a small text-based PDF, and confirm. Expect a chip named after the PDF in the Lumen composer and no PDF viewer tab. Ask a question whose answer is stated in the file and send it.

Drive imports support images, text and code, and native Docs, Sheets and Slides as text or CSV exports. A PDF is fetched from Drive and converted locally to page-numbered text with bundled PDF.js. Lumen also attempts to render a first-page preview in the composer. PDF import allows up to 12 MB per source file, reads at most 200 pages, and keeps up to about 430 KB of extracted text within the shared 450 KB attachment text limit. Image-only scans need OCR first. Password-protected files, visual PDF layout and embedded images are unsupported. Drive attachments apply to the message you send; reattach the file for a follow-up that needs the original document text.

## Data and privacy

Lumen sends your prompts, recent conversation context and selected attachments to Google through Antigravity. If you enable or approve page context, it can also send page text, screenshots, thumbnail crops, or recent tab frames. Tab audio is included when explicitly shared and available. A PDF's extracted text is sent when you submit the message. The optional hosted Picker runs Google's Picker and OAuth code, and Lumen uses temporary OAuth authorization to retrieve selected Drive files. Lumen does not intentionally persist the Picker token or put it in its own URLs. Use a host you trust.

Lumen saves chat messages and attachment names in Brave's profile-local extension storage (`chrome.storage.local`). It does not sync chat history with Gemini. Delete local conversations in **Chats**. This does not delete data already processed or retained by Google or the CLI.

## Troubleshooting

- **Native host not found**. Confirm you registered the ID displayed in the current profile. Check the generated manifest and executable paths, restart Brave, and use the optional Chrome registry fallback if needed.
- **Helper found but signed out**. Verify the CLI exists at the expected path, finish its official Google login, and use **Check connection**. Account eligibility, quota, and model availability are controlled by Google.
- **Picker stays on Connecting**. Check the exact extension origin, deployed URL and opener headers. OAuth origin errors usually indicate a mismatched authorized JavaScript origin. A key error can indicate API or referrer restrictions. Confirm test-user access if OAuth is in Testing.
- **PDF is missing or rejected**. Use the current Picker deployment and extension together, choose **PDFs**, and confirm the account can download the file. For scans, use a PDF with a selectable text layer.
- **PowerShell blocks scripts**. Inspect the scripts, then run them with a suitable policy for the current process consistent with your organization's rules.

## Build and verify

No bundling step is required for the extension or the hosted Picker. Run `scripts/Build-Bridge.ps1` to compile just the Windows helper. Run `node LumenBridge/test-google-picker.cjs` with Node.js 24 or later for mocked Picker and Drive checks. Run `node LumenBridge/test-pdf.mjs` for PDF extraction checks and `scripts/Test-Release.ps1` for a fresh-profile smoke test. See [verification notes](VERIFICATION.md), [release notes](RELEASE-NOTES.md), and [third-party notices](THIRD-PARTY-NOTICES.md).

See [Publishing](PUBLISHING.md) for the private GitHub repository and release commands.
