# Lumen v1.0.21 source preview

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