# Think First — Google Play Store Listing & Policy Pack

Ready-to-paste copy and policy answers for **Google Play Console**.

---

## 1. Basic Store Listing

- **App name**: `Think First — Mindful App Blocker`
- **Package ID**: `com.thinkfirst.focus`
- **Category**: `Productivity` (or `Health & Fitness`)
- **Short description** (75 / 80 chars):
  > Break mindless scrolling with a quick math challenge before distracting apps.

### Full Description (Paste into Play Console)

> **Stop opening social media on autopilot.**
>
> Think First adds a quick, intentional pause before your most distracting apps open. Instead of harsh, permanent locks you end up bypassing, Think First asks you to solve a short math problem — giving your brain a moment to ask: *"Do I really need to open this right now?"*
>
> **How It Works**
> 1. **Choose apps to protect** — Pick from suggested social apps or any installed app on your phone.
> 2. **Solve a quick math challenge** — Pick Easy, Medium, or Hard difficulty.
> 3. **Get a timed unlock** — Solve correctly to unlock the app for 5–30 minutes. When time runs out, it automatically re-locks (or tap Lock anytime to re-lock early).
> 4. **Mindful cooldown** — Miss too many attempts and Think First gives you a calm breathing cooldown before trying again.
>
> **Built for Real Daily Focus**
> - **Focus Streaks & 7-Day Chart** — Track blocks today, estimated minutes reclaimed, daily streaks, and weekly progress.
> - **Scheduled Protection Windows** — Protect apps 24/7 or only during work, study, or overnight hours (30-minute increments).
> - **Light & Dark Mode** — Calm themes with optional haptic feedback.
> - **100% Offline & Private** — Zero accounts, zero ads, zero tracking, zero servers. Your settings and stats never leave your phone.
> - **Banking-App Friendly** — Uses standard Android Usage Access and Display Over Other Apps (no Accessibility Service required), so banking and finance apps continue working normally.

---

## 2. Graphics Checklist

- **App Icon (512×512 PNG)**: `store-assets/play-store-icon-512.png`
- **Feature Graphic (1024×500 PNG)**: `store-assets/feature-graphic-1024x500.png`
- **Phone Screenshots (capture 4–6 on your device)**:
  1. Home Dashboard (Motivation card, Blocks Today, Streak & 7-Day chart)
  2. Protected Apps tab (real app icons + protection toggles)
  3. Lock Screen math challenge (Light or Dark mode)
  4. Cooldown screen ("Take a Breath")
  5. Settings screen (Difficulty, Timers, Protection Schedule, Dark Mode)

---

## 3. Privacy Policy (GitHub Pages)

1. Commit and push `docs/privacy-policy.html` and `docs/index.html` to `main`.
2. In GitHub: open `https://github.com/nakropnr/think-first/settings/pages`.
3. Under **Build and deployment → Source**, choose **Deploy from a branch** → Branch **`main`** → Folder **`/docs`** → **Save**.
4. After ~1 minute, verify the live URL works and paste it into **Play Console → Policy → App content → Privacy policy**:
   - `https://nakropnr.github.io/think-first/privacy-policy.html`

---

## 4. Play Console Policy Declarations

### Data Safety
- Does your app collect or share any of the required user data types? → **No**
- All app data stays strictly offline on the user's device.

### Ads
- Does your app contain ads? → **No**

### Target Audience
- Target age group: **13–15, 16–17, 18 and over** (do not select Under 13).

### Foreground Service (`specialUse`) Declaration
- **Description / Justification**:
  > Think First is a user-configured mindful app blocker. When the user grants Usage Access and Display Over Other Apps and selects apps to protect, a lightweight local `specialUse` foreground service monitors foreground app switches while the screen is on (automatically pausing when the screen turns off) so the app can immediately display a math challenge before a protected app opens and re-lock it when the user's timed unlock expires. No user data or screen content is collected or transmitted.
- **Required Video Link**: Record a 30–60 second screen recording on your phone showing:
  1. Opening Think First → **Apps** → **Set Up Protection** (granting Usage Access + Display Over Other Apps).
  2. Selecting a distracting app (e.g., YouTube or Instagram).
  3. Launching that app from the home screen → Think First's math challenge appearing automatically.
  4. Solving the math problem → target app opening.
  Upload as **Unlisted** on YouTube and paste the link into Play Console's Foreground Service declaration form.

---

## 5. Production Build Command

```powershell
cd e:\think-first\frontend
npm run build:android:prod
```

Download the `.aab` from EAS when finished and upload it to **Play Console → Testing → Internal testing** first (the very first `.aab` upload must be done manually in the browser; subsequent releases can use `eas submit --platform android`).
