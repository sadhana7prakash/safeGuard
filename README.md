# SafeGuard SOS — Prototype Project

A complete, zero-dependency personal safety web app & PWA prototype ready to open and run directly in **VS Code**.

> **Prototype Disclaimer:** This project is intentionally **NOT connected** to `100`, `112`, `911`, or any official emergency authority numbers. Official emergency numbers are blocked in the contact form validator. Alerts are simulated strictly for your added **Family & Friends** contacts.

---

## Features Implemented

1. **Animated Logo Splash Screen (3 seconds)** — Shows SafeGuard SOS branding with radar pulse and progress bar, then opens the Login screen automatically (with optional Skip button).
2. **Login Screen with Location Prompt & No-Login SOS**:
   - Prompts user to enable GPS location permission.
   - **Center SOS Alert button works even WITHOUT logging in.**
   - Mobile number + **prototype OTP generation** (random 6-digit OTP shown in an in-app demo banner with Auto-fill button).
3. **Home Screen & 5-Second SOS Countdown**:
   - Prominent central SOS Alert button.
   - Clicking SOS starts a **5-second countdown ring** allowing **Cancel** (for accidental presses) or **Send Now**.
   - Quick status cards for Location, Voice Guard, Saved Contacts, Trigger Words, and **30s / 60s (1-minute)** recording duration selector.
4. **Active SOS Alert Screen**:
   - Displays **"The alert signal has been sent"** confirmation banner.
   - Captures **GPS location** (latitude, longitude, accuracy, OpenStreetMap & Google Maps links; graceful demo fallback if GPS denied).
   - **Rear Camera → Darkness/Black-Frame Check → Auto Selfie Fallback**: samples rear camera luminance on an offscreen canvas (`0–255`). If rear view is completely dark/black (`< 18`), automatically switches to the front/selfie camera and picks the clearer view.
   - Records **video + audio for 1 minute (60s)** (configurable to 30s) with blinking **REC** badge, timer, live audio level bars, simulated feed fallback if no webcam is granted, early stop button, in-app `<video controls>` playback, and **Download `.webm`** button.
   - Displays simulated alert dispatch receipts for saved Family & Friends contacts.
5. **Family & Friends Contacts Manager**:
   - Add, edit, and delete personal trusted contacts (`localStorage` persisted).
   - Blocks official numbers (`100`, `112`, `911`, etc.) so only personal contacts can be added.
   - Pre-loaded with 2 clearly labeled sample demo contacts.
6. **Voice Trigger Words & Speech-to-Text Verification**:
   - Default trigger words: **`"save me"`** and **`"help me"`** (toggleable ON/OFF).
   - Add and delete custom trigger phrases.
   - Live **Web Speech API** speech-to-text recognition showing the exact converted transcript and whether it matches an active trigger word.
   - Includes a **Speech Verification Tester** so you can test phrases even without a microphone or in browsers without Web Speech API.
   - Supports **Screen Wake Lock** and **Browser Notifications**.
7. **Closed-App / Background Mode Simulator**:
   - Since web browsers block secret microphone access once a tab is completely closed, the prototype includes a **Closed-App Lock-Screen Simulator** so you can demo speaking `"save me"` / `"help me"` and watching the app wake into SOS mode automatically.
   - Includes `native-background-reference/AndroidVoiceGuardService.kt` showing how real closed-app listening works on Android via a Foreground Service.
8. **Alert History Panel**:
   - Logs all triggered and cancelled SOS alerts locally with timestamp, trigger source, location map links, camera used, duration, and recipient count.

---

## How to Run in VS Code (Fastest Way — Zero `npm install` Needed!)

1. **Extract** the `.zip` file.
2. Open **VS Code** → **File → Open Folder...** → select `safeguard-sos-prototype`.
3. Open the VS Code Terminal (`Ctrl + ~` on Windows / `Cmd + ~` on Mac) and run:
   ```bash
   npm start
   ```
   *(or `node server.mjs`)*
4. Open your browser to **`http://localhost:5173`** (use **Chrome** or **Edge** for full Camera, Mic, Geolocation, and Web Speech API support!).

### Alternative Ways to Run
- **VS Code Task:** Press `Ctrl + Shift + B` to run the preconfigured build task (`Run SafeGuard SOS Server`).
- **VS Code Debugger:** Press `F5` (uses `.vscode/launch.json`).
- **Live Server Extension:** Right-click `index.html` → **Open with Live Server**.

---

## Folder Structure

```text
safeguard-sos-prototype/
├── .vscode/                        # Ready-to-use VS Code tasks, launch & settings
├── native-background-reference/    # Android Kotlin ForegroundService blueprint
├── public/                         # App icon SVG, PWA manifest & Service Worker
├── src/
│   ├── components/                 # Splash, Login, Home, Countdown, Active SOS, Contacts, Voice, History, Lock-Screen Overlay
│   ├── styles/main.css             # Responsive mobile-frame & dark UI stylesheet
│   ├── utils/                      # storage, location, mediaCapture (rear/selfie luminance check), voiceGuard
│   └── app.js                      # Main application controller
├── index.html                      # Entry HTML
├── package.json                    # Scripts (zero external dependencies!)
├── server.mjs                      # Built-in Node.js static server (localhost:5173)
└── README.md                       # You are here
```

---

## Browser Permissions Tip

- Always open via `http://localhost:5173` (browsers treat `localhost` as a secure context and allow Camera, Microphone, Geolocation, Speech Recognition, Notifications, and Service Worker).
- If you deny Camera or GPS during testing, the prototype automatically switches to a clearly labeled **Simulated Feed / Demo Coordinates** fallback so every flow remains testable end to end.
