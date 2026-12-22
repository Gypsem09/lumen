# Release verification

## Passed

- Compiled the Windows helper from the staged C# source using the Windows .NET Framework compiler.
- Exercised native messaging framing directly. The generated manifest's extension origin received a framed unsupported-request response and a different origin received no response.
- Loaded the unpacked release in an isolated fresh Brave profile. The side panel and native messaging API loaded. The normal Brave registry entry alone returned "Specified native messaging host not found" on this machine. With the documented Chrome registry fallback, the fresh Brave profile reached the compiled helper and received its expected framed reply. The temporary release host registrations were removed after the test.
- In that fresh profile, simulated a Picker selection and the Drive API response using a generated PDF. The actual Lumen code fetched, parsed and attached the PDF text to the composer. Verified its filename chip, page number and sample text, and confirmed that no viewer tab opened.
- Picker and Drive mocks covered scope, opener validation, multiselect, exports, file size limits, PDF retrieval and HTTP errors. The PDF fixture test covered readable text, empty text and invalid PDFs. PDF.js emitted Node-only rendering/font warnings during that extraction-only test.
- Scanned the staged files for known deployment identifiers, credential patterns, personal email and Windows user paths. No matches. The release folder was staged from source and has no inherited Git history. Only the distributable PDF.js code and its asset files and licenses are vendored.

## Still needs manual testing

- Install the official Antigravity CLI, complete Google sign-in and verify Account → Check connection, model listing and an actual chat reply. The smoke test exercises the native connection without signing in or transmitting a prompt.
- Set up the optional Picker with a separate Cloud project and HTTPS deployment. In Brave, authorize the test account, select a real text-based PDF, and ask a question about the file. The test above uses mocked Drive and Picker responses. It does not validate a live OAuth session or a model answer.
- Verify PDF rendering against a real document if you rely on the optional first-page preview. The test asserts the attachment and text, not the preview image.

The working Lumen folders, installed extension, Antigravity login, existing Google Cloud project and live Netlify deployment were left unchanged.
