# Push "Think First" to GitHub

No code is built or changed. Pushing to GitHub is an Emergent platform action, not a feature. These are the steps.

## Who it's for
You, pushing the current "Think First" codebase to a GitHub repository so you have it outside Emergent.

## What happens

**Before you start**
- A paid Emergent plan is required. Save to GitHub isn't on the free tier.
- Connect GitHub once: click your **profile icon** (top right) → **"Connect GitHub"** → authorize Emergent to access your repositories on the GitHub page that opens.

**Pushing the code**
1. In the chat screen, click **"Save to GitHub"**.
2. Pick a branch, or create a new one.
3. Click **"PUSH TO GITHUB"**. No commit message is needed.

**Good to know**
- Future changes do not push on their own. Click "Save to GitHub" again after each finished feature — it's your checkpoint.
- If a push fails with a "conflict detected" error, push to a new branch instead and merge it in GitHub later.
- New repo vs. existing repo, and private vs. public, are chosen in the push dialog on Emergent.
- Connection issues: GitHub → Settings → Applications → Installed GitHub Apps → uninstall **Emergent** → reconnect from your Emergent profile.
- If problems continue: email **support@emergent.sh** with a screenshot and your job ID (the **(i)** button in the top right of the chat).

## Assumptions
- Nothing in `/app` is modified. No files are added, removed, or renamed as part of this.
- The current codebase as-is is what gets pushed.
- No `.github/` workflows, README updates, or license files are being added right now. If you want any of those, ask and they'll be added before the next push.
