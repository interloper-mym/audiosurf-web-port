#!/bin/sh
# usage: bass.sh SONG(relative to engine) OUT_NAME [PCM_SECONDS]   run from webport
timeout 60 /c/Windows/SysWOW64/WindowsPowerShell/v1.0/powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/oracle/bass.ps1 "$(cygpath -wa ../engine)" "$(cygpath -wa "../engine/$1")" "$(cygpath -wa "re/audio/$2")" "${3:-20}"
