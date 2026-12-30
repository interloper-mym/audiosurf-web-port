#!/bin/sh
# Decompile a channel plugin with Ghidra. usage: disrange.sh DLL OUT.asm START END
export JAVA_HOME="C:\\Program Files\\Eclipse Adoptium\\jdk-25.0.5.10002-hotspot"
# Keep Ghidra settings and caches out of AppData, which this desktop app redirects.
mkdir -p "$HOME/Tools/ghidra/settings" "$HOME/Tools/ghidra/tmp"
export JAVA_TOOL_OPTIONS="-Dapplication.settingsdir=$(cygpath -m "$HOME/Tools/ghidra/settings") -Dapplication.cachedir=$(cygpath -m "$HOME/Tools/ghidra/tmp") -Dapplication.tempdir=$(cygpath -m "$HOME/Tools/ghidra/tmp") -Djava.io.tmpdir=$(cygpath -m "$HOME/Tools/ghidra/tmp")"
here=$(cd "$(dirname "$0")" && pwd -W); prj=$(mktemp -d "$HOME/Tools/ghidra/prj.XXXX")
"$HOME/Tools/ghidra/ghidra_12.2_PUBLIC/support/analyzeHeadless.bat" "$(cygpath -w "$prj")" p -import "$(cygpath -w "$1")" -scriptPath "$(cygpath -w "$here/ghidra")" -postScript DumpRange.java "$(cygpath -w "$2")" "$3" "$4" -deleteProject </dev/null 2>&1 | grep -iE 'error|exception|Import succeeded|REPORT: Analysis' | head -12
rm -rf "$prj"
