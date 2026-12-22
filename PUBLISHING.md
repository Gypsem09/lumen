# Publish the reviewed release

From PowerShell, install the [GitHub CLI](https://cli.github.com/) if needed, then open a fresh terminal:

```powershell
winget install --id GitHub.cli --exact
gh auth login --hostname github.com --git-protocol https --web
gh auth setup-git
```

Authenticate in GitHub's browser flow. Run these commands from the **lumen-release** folder only. Verify the workspace path with `Get-Location` before staging anything.

```powershell
git init -b main
git add -- .
git diff --cached --name-only
git diff --cached --stat
git commit -m "Prepare Lumen v1.0.21"
gh repo create lumen --public --source . --remote origin --push
gh repo view --json nameWithOwner,visibility,url
```

The file list should contain the extension, the native source and tests, sanitized Picker source, scripts and documentation. It should exclude configured Picker credentials, binaries, logs, browser profiles, the release ZIP, and all files outside this release folder. If a repository named lumen already exists, review its owner and contents before pushing. Do not replace existing history.

To publish a GitHub Release in the repository after carrying out the manual checks in VERIFICATION.md, run this from the release folder with the ZIP beside it:

```powershell
gh release create v1.0.21 "../lumen-v1.0.21-source.zip" --title "Lumen v1.0.21" --notes-file RELEASE-NOTES.md --prerelease
```

Leave the original code unlicensed until the owner chooses a license.
