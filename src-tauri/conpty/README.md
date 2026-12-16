# Bundled ConPTY (Windows)

`conpty.dll` and `OpenConsole.exe` from Microsoft's
[Microsoft.Windows.Console.ConPTY](https://www.nuget.org/packages/Microsoft.Windows.Console.ConPTY)
package, the console host that Windows Terminal itself runs. MIT licensed
(`LICENSE.txt`), both files signed by Microsoft Corporation.

`tauri.windows.conf.json` installs them beside `kelyfos.exe`. portable-pty
loads a `conpty.dll` found there before the copy built into Windows, and that
`conpty.dll` starts the `OpenConsole.exe` next to it. Nothing in Kelyfos names
either file: delete them and every terminal falls back to the inbox ConPTY.

Every open terminal runs that `OpenConsole.exe`, so it is in use for as long as
any terminal is. `src-tauri/windows/hooks.nsh` makes the installer and the
uninstaller close the app, then stop this folder's console hosts, before they
touch the files: otherwise an update could fail to replace `OpenConsole.exe`,
or skip it and leave the two files at different versions.

Why bother: the inbox host changes only with Windows and runs years behind, and
it rewrites each program's output into repaints of its own. Lines with emoji,
status bars (Claude Code's) and full-screen programs came out torn. VS Code,
WezTerm and Herdr ship this same pair for the same reason.

## Current version

`1.25.261109001` (x64)

| File | SHA-256 |
| --- | --- |
| `conpty.dll` | `e971856f89748dc3b458125e9afdd79b5e9574a7c937676116d3cbbd3b71f492` |
| `OpenConsole.exe` | `b17e48b07ef153b420f0a6e178bacd31fb4c3390e21ae746586213fc0719a775` |

## Updating

1. Download `https://api.nuget.org/v3-flatcontainer/microsoft.windows.console.conpty/<version>/microsoft.windows.console.conpty.<version>.nupkg`
   (a zip). Take a stable version, not a `-preview`.
2. Copy `runtimes/win-x64/native/conpty.dll` and
   `build/native/runtimes/x64/OpenConsole.exe` over the files here. They must
   come from the same version.
3. Check both are signed:
   `Get-AuthenticodeSignature conpty.dll, OpenConsole.exe` shows `Valid` and
   `CN=Microsoft Corporation`.
4. Update the version and hashes above.

Only x64 is bundled, because the release builds only an x64 installer. An arm64
installer would need the arm64 pair.
