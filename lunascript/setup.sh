#!/bin/sh
set -eu
src=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
: "${HOME:?HOME must be set}"
for file in SKILL.md lunascript.py smoke_test.py; do
    if [ ! -f "$src/$file" ]; then
        printf "Missing required file: %s\n" "$src/$file" >&2
        exit 1
    fi
done
for root in "$HOME/.opencode/skills" "$HOME/.claude/skills" "$HOME/.codex/skills"; do
    target="$root/lunascript"
    mkdir -p "$root"
    if mkdir "$target" 2>/dev/null; then
        cp "$src/SKILL.md" "$src/lunascript.py" "$src/smoke_test.py" "$target/"
        printf "Installed: %s\n" "$target"
    elif [ -e "$target" ] || [ -L "$target" ]; then
        printf "Already exists; skipped: %s\n" "$target"
    else
        printf "Could not create: %s\n" "$target" >&2
        exit 1
    fi
done
