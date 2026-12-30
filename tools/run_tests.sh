#!/bin/sh
# Run the browser tests in headless Edge. usage: run_tests.sh [core|input|ride|audio|menu|effects|scenery|skins|tutorial ...]
PYTHONIOENCODING=utf-8 python "$(dirname "$0")/run_tests.py" "$@"
