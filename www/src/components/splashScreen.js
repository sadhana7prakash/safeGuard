export function renderSplashScreen() {
  return `
    <div class="splash-screen">
      <div class="splash-logo-wrap">
        <div class="splash-ring"></div>
        <div class="splash-ring delay"></div>
        <img class="splash-logo" src="./public/icon.svg" alt="SafeGuard SOS Logo" />
      </div>
      <div>
        <h1 class="splash-title">SafeGuard SOS</h1>
        <p class="splash-sub">
          Personal safety prototype with live location, 1-minute video & audio capture, and voice trigger alerts.
        </p>
      </div>
      <div class="splash-progress-track" aria-label="Loading SafeGuard SOS">
        <div class="splash-progress-bar"></div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" id="skipSplashBtn">Skip Intro</button>
      <p class="tiny-note" style="max-width:260px;">
        Prototype Mode: Connects only to your added Family &amp; Friends contacts. Official numbers (100 / 112) are not connected.
      </p>
    </div>
  `;
}
