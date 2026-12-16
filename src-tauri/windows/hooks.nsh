; Kelyfos's NSIS installer hooks (bundle.windows.nsis.installerHooks in
; tauri.windows.conf.json).
;
; Every open terminal runs the bundled OpenConsole.exe from the install folder
; (src-tauri/conpty). When kelyfos.exe exits, for an update or because the
; installer closed it, each of those console hosts still has to wind down the
; shell it was running before it exits, and until then its file is in use. The
; template only waits for kelyfos.exe, so an update could find OpenConsole.exe
; locked: the copy fails, or in passive mode is skipped, leaving conpty.dll
; and OpenConsole.exe from two versions, which must match.
;
; The hooks run before the template's own "is the app running" check, so they
; make that check themselves first, with the template's own prompt: a
; terminal is never cut off under an app that is still open. Whatever
; OpenConsole.exe from this folder is left after that has lost its app, and is
; stopped. Only this folder's copies: Windows Terminal runs an OpenConsole.exe
; of its own, which is left alone.
;
; The folder goes to PowerShell through the environment, not inside the
; command, so a path with a quote in it (a user name like O'Brien) cannot
; break the script. Win32_Process gives every process's path whatever the
; installer's bitness, which Get-Process's Path does not from a 32-bit one.

!macro KELYFOS_STOP_CONSOLE_HOSTS
  !insertmacro CheckIfAppIsRunning "${MAINBINARYNAME}.exe" "${PRODUCTNAME}"
  System::Call 'kernel32::SetEnvironmentVariable(t "KELYFOS_INSTDIR", t "$INSTDIR")'
  nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "$$d = [IO.Path]::GetFullPath($$env:KELYFOS_INSTDIR).TrimEnd('\') + '\'; Get-CimInstance Win32_Process -Filter 'Name=''OpenConsole.exe''' | Where-Object { $$_.ExecutablePath -and $$_.ExecutablePath.StartsWith($$d, 'OrdinalIgnoreCase') } | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue; Wait-Process -Id $$_.ProcessId -Timeout 3 -ErrorAction SilentlyContinue }"`
  Pop $0
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro KELYFOS_STOP_CONSOLE_HOSTS
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro KELYFOS_STOP_CONSOLE_HOSTS
!macroend
