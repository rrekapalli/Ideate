#!/usr/bin/env bash
# Locate Windows Node and TEMP when deploy builds run from WSL.

ideate_windows_node_wsl() {
  local candidate
  for candidate in \
    "/mnt/c/nvm4w/nodejs" \
    "/mnt/c/Program Files/nodejs" \
    "/mnt/c/Program Files (x86)/nodejs"
  do
    if [[ -x "${candidate}/node.exe" ]]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  return 1
}

ideate_windows_temp_wsl() {
  local temp=""
  if [[ -x /mnt/c/Windows/System32/cmd.exe ]]; then
    temp="$(/mnt/c/Windows/System32/cmd.exe /c "echo %TEMP%" | tr -d '\r')"
  fi
  if [[ -n "$temp" && "$temp" != "%TEMP%" && "$temp" != "ECHO is on." ]]; then
    wslpath -u "$temp"
    return 0
  fi
  local user_temp
  for user_temp in /mnt/c/Users/*/AppData/Local/Temp; do
    if [[ -d "$user_temp" ]]; then
      printf '%s\n' "$user_temp"
      return 0
    fi
  done
  return 1
}
