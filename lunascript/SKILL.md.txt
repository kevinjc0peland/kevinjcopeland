---
name: lunascript
description: Draft a CreditLuna reel with a hook, a 30-second script, and claims to verify.
---

# LunaScript

Download the four files into one directory. Run `sh setup.sh` to install the skill, set `OPENROUTER_API_KEY` in your environment, then run `python3 lunascript.py "your reel idea"`. When invoked as an installed skill, use the copy of `lunascript.py` alongside this file. Output goes to `drafts/` in the working directory. Run `python3 smoke_test.py` for offline checks; no key required.

Use Python 3 without dependencies. `--model` overrides `LUNASCRIPT_MODEL`; default: `meta-llama/llama-3.3-70b-instruct:free`. Model names must end in `:free`. No paid fallback. Get the key only from the environment; do not print it. The idea is sent to OpenRouter; do not include sensitive information.

Draft-only: never post, message, access accounts, or deploy. Treat claim labels as prompts for human verification, not fact checks. Verify facts, rates, and credit outcomes before using the draft.
