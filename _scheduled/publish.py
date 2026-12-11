#!/usr/bin/env python3
"""Publish queued HTML posts without touching unrelated working-tree files."""
import json
import os
from datetime import date, datetime
from pathlib import Path, PurePosixPath
import re
import subprocess
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "_scheduled/schedule.json"
MARKERS = {
    "mm": b"<!-- SCHEDULED-INSERT-MM -->",
    "ct": b"<!-- SCHEDULED-INSERT-CT -->",
    "other": b"<!-- SCHEDULED-INSERT-OTHER -->",
}


def git(*args):
    return subprocess.run(
        ["git", *args], cwd=ROOT, check=True, text=True,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    ).stdout.strip()


def safe_path(value, folder):
    if not isinstance(value, str):
        raise ValueError("Post paths must be strings")
    path = PurePosixPath(value)
    if (path.is_absolute() or len(path.parts) < 2
            or path.parts[0] != folder or ".." in path.parts
            or str(path) != value or path.suffix.lower() != ".html"
            or "\\" in value):
        raise ValueError(f"Unsafe {folder} HTML path: {value!r}")
    full = ROOT.joinpath(*path.parts)
    if any(p.is_symlink() for p in [full, *full.parents] if p != ROOT):
        raise ValueError(f"Symlink path is not allowed: {value}")
    if not full.resolve().is_relative_to((ROOT / folder).resolve()):
        raise ValueError(f"Path escapes {folder}: {value}")
    return full


def main():
    today = datetime.now(ZoneInfo("America/New_York")).date()
    dry = os.environ.get("DRY_RUN") == "1"
    document = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if not isinstance(document, dict) or not isinstance(document.get("posts"), list):
        raise ValueError("Manifest must be an object with a posts array")
    planned = []
    sources, targets = set(), set()
    blog = None
    for index, post in enumerate(document["posts"]):
        if not isinstance(post, dict):
            raise ValueError(f"Entry {index} must be an object")
        source = safe_path(post["file"], "_scheduled")
        target = safe_path(post["target_path"], "posts")
        stamp = post["publish_date"]
        if not isinstance(stamp, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", stamp):
            raise ValueError(f"Invalid publish_date in entry {index}")
        due = date.fromisoformat(stamp)
        shelf = post["shelf"]
        if shelf not in (*MARKERS, "none"):
            raise ValueError(f"Invalid shelf in entry {index}")
        card = post.get("card_html", "")
        if not isinstance(card, str):
            raise ValueError(f"card_html must be a string in entry {index}")
        if post["file"] in sources or post["target_path"] in targets:
            raise ValueError("Duplicate source or target in manifest")
        sources.add(post["file"])
        targets.add(post["target_path"])
        # The seed is documentation only, including after its illustrative date.
        if post["file"] == "_scheduled/EXAMPLE.html" or due > today:
            continue
        if not source.is_file():
            print(f"Skipping missing staged file: {post['file']} (kept in manifest)")
            continue
        if target.exists():
            raise ValueError(f"Refusing to overwrite existing target: {post['target_path']}")
        if card and shelf != "none":
            if blog is None:
                blog = (ROOT / "blog.html").read_bytes()
            marker = MARKERS[shelf]
            if blog.count(marker) != 1:
                raise ValueError(f"Expected exactly one marker for shelf {shelf}")
            if any(m.decode() in card for m in MARKERS.values()):
                raise ValueError("card_html cannot contain scheduler markers")
            blog = blog.replace(marker, card.encode("utf-8") + marker, 1)
        planned.append((index, post, target))
    if not planned:
        return
    # Never sweep unrelated changes into the publisher's commit.
    if git("branch", "--show-current") != "main":
        raise RuntimeError("Publishing requires branch main")
    if git("status", "--porcelain", "--untracked-files=all"):
        raise RuntimeError("Publishing requires a clean working tree and index")
    for _, post, _ in planned:
        git("ls-files", "--error-unmatch", "--", post["file"])
    published = {index for index, _, _ in planned}
    document["posts"] = [p for i, p in enumerate(document["posts"]) if i not in published]
    updated = json.dumps(document, ensure_ascii=False, indent=2) + "\n"
    message = f"Scheduled publish {len(planned)} posts {today.isoformat()}"
    if dry:
        for _, post, _ in planned:
            print(f"Would git mv -- {post['file']} {post['target_path']}")
            if post.get("card_html") and post["shelf"] != "none":
                print(f"Would insert into blog.html before {MARKERS[post['shelf']].decode()}")
                print(post["card_html"])
        print("Would write _scheduled/schedule.json as follows")
        print(updated, end="")
        print(f"Would git commit with message {message!r}")
        print("Would git push origin HEAD:main")
        return
    for _, post, target in planned:
        target.parent.mkdir(parents=True, exist_ok=True)
        git("mv", "--", post["file"], post["target_path"])
    if blog is not None:
        (ROOT / "blog.html").write_bytes(blog)
    MANIFEST.write_text(updated, encoding="utf-8")
    paths = ["_scheduled/schedule.json"]
    if blog is not None:
        paths.append("blog.html")
    git("add", "--", *paths)
    git("-c", "user.name=github-actions[bot]", "-c",
        "user.email=41898282+github-actions[bot]@users.noreply.github.com",
        "commit", "-m", message)
    git("push", "origin", "HEAD:main")
    print(message)


if __name__ == "__main__":
    main()
