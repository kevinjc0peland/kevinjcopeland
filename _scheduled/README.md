# The scheduler

The machine checks the queue twice a day. It uses the calendar date in America/New_York, moves each due HTML file into posts with git mv, optionally puts its exact book card before the chosen shelf marker, removes the published entry from the queue, commits only its own changes and pushes main. Nothing due means no commit. A missing file is reported and its entry stays queued.

## Queue a post

1. Save the complete post HTML as _scheduled/your-slug.html and commit it with the queue entry.
2. Add an object to the posts array in _scheduled/schedule.json. Use file for the staged HTML path, publish_date for YYYY-MM-DD in Eastern time, target_path for a new posts/your-slug.html path, and shelf for mm, ct, other or none.
3. Optionally add card_html as a JSON-escaped string containing the exact finished book card. Use the existing book markup and unique excerpt IDs. Link to the target_path. The card goes immediately before the shelf marker. With none or no card, the post publishes without a shelf card.
4. Commit the staged file and manifest together to main. Keep the working tree clean. Never reuse an existing target path.

The EXAMPLE.html entry dated 2099-01-01 is only a labeled example. The publisher explicitly ignores that filename forever. Copy its shape, not its filename, to queue a real post.

## Test and run

Run DRY_RUN=1 python3 _scheduled/publish.py in a clean checkout on main to print every planned move, card, updated manifest, commit and push without changing anything. A future-only queue is quiet. To test an actual plan safely, use a disposable local clone with a due sample and DRY_RUN=1. Remove the sample before pushing.

In GitHub open Actions, select Publish scheduled posts, then Run workflow on main. That button is a REAL publishing run, not a dry run. With only the example queued, it publishes nothing. Review logs for missing files or validation errors. The publisher refuses unsafe paths, symlinks, duplicate paths, existing targets, invalid dates or shelves, a dirty checkout, and missing or duplicate shelf markers.

## Timing and deployment

Cron runs at 13:15 and 14:15 UTC daily. One is 9:15 AM Eastern depending on daylight saving time. Both are date-based checks, so publication can occur at 8:15 AM in winter or 9:15 AM in summer. GitHub can delay or skip scheduled runs, so this is not an exact-time guarantee.

GitHub does not start a branch-based Pages build for a GITHUB_TOKEN push. The separately approved Deploy Pages workflow therefore runs after a successful publisher run, on ordinary pushes to main, or manually. It builds main with Jekyll, then deploys the Pages artifact. Pages must use GitHub Actions as its source. No publishing token beyond GITHUB_TOKEN is required.

## Privacy and upkeep

No .nojekyll file existed at the root when this was built. The Pages workflow deliberately uses Jekyll, which excludes underscore-prefixed folders such as _scheduled. Staged posts are not served on the site, but this repository is public and anyone who digs can read staged posts and their history. Never stage secrets. Adding .nojekyll or changing to a raw-copy build defeats the underscore protection and could make staged files URL reachable.

GitHub pauses scheduled workflows in public repositories after 60 days without repository activity. The bench watches for inactivity and checks that the schedule stays enabled. This script does not implement an independent inactivity monitor. After a pause, re-enable it in Actions and review the queue before a manual run.

The bench computes the six and twelve month follow-up dates from each original post's publish date. Those dates are an editorial bench responsibility, not a date calculation performed by this publishing script.

Only staged HTML moves, the queue manifest and optional blog card insertion belong to a publish commit. The site design, existing cards, and existing post files stay untouched.
