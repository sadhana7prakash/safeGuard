import { icons } from './icons.js';

export function renderHomeScreen(state) {
  const { locationStatus, contacts, triggers, settings, voiceStatus } = state;
  const activeTriggers = triggers.filter((t) => t.enabled !== false);
  const voiceListening = voiceStatus === 'listening';

  return `
    <div class="screen-scroll">
      <div class="notice-banner warning">
        ${icons.alertTriangle(15)}
        <div>
          <strong>Safe Prototype:</strong> Sends simulated alerts only to your <strong>${contacts.length}</strong> saved Family &amp; Friends contact${contacts.length === 1 ? '' : 's'}. No official numbers (100 / 112) connected.
        </div>
      </div>

      <div class="sos-center-zone">
        <div class="sos-ring-container">
          <div class="sos-pulse"></div>
          <div class="sos-pulse second"></div>
          <button type="button" class="sos-main-btn" id="homeSosBtn" aria-label="Press SOS Alert Button">
            <span class="sos-main-label">SOS</span>
            <span class="sos-main-sub">Tap for Alert</span>
          </button>
        </div>
        <p class="sos-caption">
          Starts a <strong>5-second countdown</strong> (you can cancel anytime), captures GPS, checks rear/selfie camera brightness, and records video + audio for <strong>${settings.recordingDurationSec}s</strong>.
        </p>
      </div>

      <div class="status-grid">
        <div class="stat-tile">
          <div class="stat-label">${icons.mapPin(12)} Location</div>
          <div class="stat-value" style="color:${locationStatus === 'granted' ? '#6ee7b7' : '#fde68a'};">
            ${locationStatus === 'granted' ? 'Ready (GPS)' : locationStatus === 'denied' ? 'Demo Fallback' : 'Tap to Check'}
          </div>
          <button type="button" class="btn btn-ghost btn-sm" style="justify-content:flex-start;padding:2px 0;" id="homeRefreshLocBtn">
            Refresh permission
          </button>
        </div>

        <div class="stat-tile">
          <div class="stat-label">${voiceListening ? icons.mic(12) : icons.micOff(12)} Voice Guard</div>
          <div class="stat-value" style="color:${voiceListening ? '#6ee7b7' : '#cbd5e1'};">
            ${voiceListening ? 'Listening' : 'Paused'}
          </div>
          <button type="button" class="btn btn-ghost btn-sm" style="justify-content:flex-start;padding:2px 0;" id="homeToggleVoiceBtn">
            ${voiceListening ? 'Stop mic guard' : 'Start mic guard'}
          </button>
        </div>

        <div class="stat-tile">
          <div class="stat-label">${icons.users(12)} Trusted Contacts</div>
          <div class="stat-value">${contacts.length} Saved</div>
          <button type="button" class="btn btn-ghost btn-sm" style="justify-content:flex-start;padding:2px 0;" data-nav="contacts">
            Manage contacts →
          </button>
        </div>

        <div class="stat-tile">
          <div class="stat-label">${icons.shield(12)} Trigger Words</div>
          <div class="stat-value">${activeTriggers.length} Active</div>
          <button type="button" class="btn btn-ghost btn-sm" style="justify-content:flex-start;padding:2px 0;" data-nav="voice">
            Edit phrases →
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.camera(15)} Recording Duration</h3>
          <span class="badge badge-info">Auto Rear → Selfie Check</span>
        </div>
        <div class="duration-toggle">
          <button
            type="button"
            class="duration-btn ${settings.recordingDurationSec === 30 ? 'active' : ''}"
            data-duration="30"
          >
            30 Seconds
          </button>
          <button
            type="button"
            class="duration-btn ${settings.recordingDurationSec === 60 ? 'active' : ''}"
            data-duration="60"
          >
            1 Minute (60s)
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.lock(15)} Test "Even When App Is Closed"</h3>
        </div>
        <p class="card-desc">
          Simulate a locked / closed phone screen while Voice Guard listens for <strong>"save me"</strong>, <strong>"help me"</strong>, or your custom trigger words and auto-wakes into SOS mode.
        </p>
        <button type="button" class="btn btn-outline btn-sm btn-block" id="homeOpenClosedSimBtn">
          ${icons.lock(14)} Launch Closed-App Simulator
        </button>
      </div>
    </div>
  `;
}
