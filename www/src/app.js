import {
  createId,
  isBlockedOfficialNumber,
  loadContacts,
  loadHistory,
  loadSettings,
  loadTriggers,
  loadUser,
  normalizePhoneDigits,
  saveContacts,
  saveHistory,
  saveSettings,
  saveTriggers,
  saveUser
} from './utils/storage.js';
import { captureCurrentLocation, checkLocationPermission, formatCoords } from './utils/location.js';
import { acquireBestCameraStream, createAudioLevelMonitor, startMediaRecording } from './utils/mediaCapture.js';
import {
  createVoiceGuardController,
  playCountdownBeep,
  releaseWakeLock,
  requestNotificationPermission,
  requestWakeLock,
  showAlertNotification
} from './utils/voiceGuard.js';
import { icons } from './components/icons.js';
import { renderSplashScreen } from './components/splashScreen.js';
import { renderLoginScreen } from './components/loginScreen.js';
import { renderHomeScreen } from './components/homeScreen.js';
import { renderSosCountdownModal } from './components/sosCountdownModal.js';
import { renderSosActiveScreen } from './components/sosActiveScreen.js';
import { renderContactsPanel } from './components/contactsPanel.js';
import { renderVoiceTriggersPanel } from './components/voiceTriggersPanel.js';
import { renderHistoryPanel } from './components/historyPanel.js';
import { renderClosedAppOverlay } from './components/closedAppOverlay.js';

const root = document.getElementById('root');

const state = {
  route: 'splash', // 'splash' | 'login' | 'main' | 'sos-active'
  tab: 'home', // 'home' | 'contacts' | 'voice' | 'history'
  user: loadUser(),
  contacts: loadContacts(),
  triggers: loadTriggers(),
  history: loadHistory(),
  settings: loadSettings(),
  sessionVideos: {}, // { [alertId]: blobUrl }

  locationStatus: 'unknown', // 'granted' | 'denied' | 'prompt' | 'unknown'
  locationError: '',

  otpFlow: {
    phone: '',
    generatedOtp: '',
    enteredOtp: '',
    error: ''
  },

  contactDraft: { id: '', name: '', relation: 'Family', phone: '' },
  contactError: '',
  triggerError: '',

  voiceStatus: 'stopped', // 'stopped' | 'listening' | 'unsupported' | 'error' | 'warning'
  voiceDetail: 'Voice Guard paused',
  lastTranscript: '',
  lastVerification: null,
  wakeLockActive: false,
  notificationPermission: typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',

  closedAppMode: false,
  countdown: null, // { total, remaining, sourceLabel, triggerPhrase, fromClosedApp }
  activeSos: null // { id, phase, sourceLabel, location, selectedCamera, cameraStatus, isSimulated, elapsedSec, durationSec, recipients, recordingUrl }
};

let splashTimerId = null;
let countdownTimerId = null;
let mediaSession = null; // { cleanup, stopMeter, recorderHandle }

const voiceController = createVoiceGuardController({
  getTriggers: () => state.triggers,
  onTranscript: (text, _isFinal, check) => {
    state.lastTranscript = text;
    state.lastVerification = check || null;
    if (state.closedAppMode || state.tab === 'voice') {
      render();
    }
  },
  onMatch: (verification) => {
    state.lastVerification = verification;
    const fromClosed = state.closedAppMode;
    if (fromClosed) {
      state.closedAppMode = false;
    }
    showAlertNotification(
      'SafeGuard SOS Triggered!',
      `Detected voice phrase "${verification.trigger}". Starting SOS alert & recording.`
    );
    // Avoid overlapping active SOS alerts
    if (!state.countdown && (!state.activeSos || state.activeSos.phase === 'completed')) {
      startSosCountdown(
        fromClosed
          ? `Closed-App Voice Trigger ("${verification.trigger}")`
          : `Voice Trigger ("${verification.trigger}")`,
        verification.trigger
      );
    } else {
      render();
    }
  },
  onStatusChange: (status, detail) => {
    state.voiceStatus = status;
    state.voiceDetail = detail;
    if (state.route === 'main' || state.closedAppMode) {
      render();
    }
  }
});

function formatTimerInline(sec) {
  const safe = Math.max(0, Math.floor(sec || 0));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }
}

async function initLocationStatus() {
  state.locationStatus = await checkLocationPermission();
}

async function requestLocationAccess() {
  state.locationError = '';
  try {
    await captureCurrentLocation({ timeout: 7000, allowFallback: false });
    state.locationStatus = 'granted';
  } catch (err) {
    state.locationStatus = 'denied';
    state.locationError = `${err.message} Prototype demo coordinates remain ready as fallback.`;
  }
  render();
}

function finishSplash() {
  if (splashTimerId) {
    clearTimeout(splashTimerId);
    splashTimerId = null;
  }
  state.route = state.user ? 'main' : 'login';
  render();
}

function startSplash() {
  state.route = 'splash';
  render();
  splashTimerId = setTimeout(finishSplash, 3000);
}

function cleanupActiveMedia() {
  if (mediaSession) {
    if (mediaSession.recorderHandle) {
      mediaSession.recorderHandle.stop();
    }
    if (typeof mediaSession.stopMeter === 'function') {
      mediaSession.stopMeter();
    }
    if (typeof mediaSession.cleanup === 'function') {
      mediaSession.cleanup();
    }
    mediaSession = null;
  }
}

function recordHistoryEntry(entry) {
  state.history = [entry, ...state.history];
  saveHistory(state.history);
}

function startSosCountdown(sourceLabel = 'SOS Button', triggerPhrase = null) {
  if (countdownTimerId) clearInterval(countdownTimerId);
  const total = state.settings.countdownSeconds || 5;
  state.countdown = { total, remaining: total, sourceLabel, triggerPhrase };
  playCountdownBeep(false);
  render();

  countdownTimerId = setInterval(() => {
    if (!state.countdown) {
      clearInterval(countdownTimerId);
      return;
    }
    state.countdown.remaining -= 1;
    if (state.countdown.remaining > 0) {
      playCountdownBeep(false);
      render();
    } else {
      clearInterval(countdownTimerId);
      countdownTimerId = null;
      const meta = { ...state.countdown };
      state.countdown = null;
      playCountdownBeep(true);
      launchActiveSos(meta.sourceLabel, meta.triggerPhrase);
    }
  }, 1000);
}

function cancelSosCountdown() {
  if (countdownTimerId) {
    clearInterval(countdownTimerId);
    countdownTimerId = null;
  }
  if (state.countdown) {
    recordHistoryEntry({
      id: createId('sos'),
      timestamp: new Date().toISOString(),
      sourceLabel: state.countdown.sourceLabel,
      triggerPhrase: state.countdown.triggerPhrase,
      status: 'Cancelled',
      location: null,
      selectedCamera: null,
      recordedSec: 0,
      recipientCount: 0
    });
  }
  state.countdown = null;
  render();
}

async function launchActiveSos(sourceLabel, triggerPhrase = null) {
  cleanupActiveMedia();
  const alertId = createId('sos');
  const durationSec = state.settings.recordingDurationSec || 60;

  state.activeSos = {
    id: alertId,
    phase: 'preparing',
    sourceLabel,
    triggerPhrase,
    location: null,
    selectedCamera: 'Checking...',
    cameraStatus: 'Capturing GPS location and checking rear camera brightness...',
    isSimulated: false,
    elapsedSec: 0,
    durationSec,
    recipients: state.contacts.map((c) => ({ ...c })),
    recordingUrl: null
  };
  state.route = 'sos-active';
  render();

  // Trigger browser notification if permitted
  showAlertNotification(
    'Alert Signal Sent (Prototype)',
    `Location & ${durationSec}s video/audio capture started. Only family/friends notified.`
  );

  if (navigator.vibrate) {
    navigator.vibrate([200, 100, 200]);
  }

  // Step 1: Capture GPS Location (graceful fallback if denied/unavailable)
  const location = await captureCurrentLocation({
    timeout: 7000,
    allowFallback: true
  });
  if (!state.activeSos || state.activeSos.id !== alertId) return;
  state.activeSos.location = location;
  state.locationStatus = location.simulated ? state.locationStatus : 'granted';
  render();

  // Step 2: Acquire best camera (Rear -> brightness check -> Selfie fallback)
  const locationText = `GPS: ${formatCoords(location)}${location.simulated ? ' (Demo)' : ''}`;
  const cam = await acquireBestCameraStream({
    locationText,
    onStatus: (msg) => {
      if (state.activeSos && state.activeSos.id === alertId) {
        state.activeSos.cameraStatus = msg;
        const el = document.getElementById('sosCameraDiagnostic');
        if (el) el.textContent = msg;
      }
    }
  });

  if (!state.activeSos || state.activeSos.id !== alertId) {
    cam.cleanup();
    return;
  }

  state.activeSos.phase = 'recording';
  state.activeSos.selectedCamera = cam.selectedCamera;
  state.activeSos.cameraStatus = cam.switchReason;
  state.activeSos.isSimulated = cam.isSimulated;
  render();

  // Attach live stream to preview element
  const preview = document.getElementById('sosLivePreview');
  if (preview && cam.stream) {
    preview.srcObject = cam.stream;
    preview.play().catch(() => undefined);
  }

  // Start real-time audio level meter
  const stopMeter = createAudioLevelMonitor(
    cam.stream,
    (level) => {
      const meter = document.getElementById('sosAudioMeter');
      if (!meter) return;
      const bars = meter.querySelectorAll('.meter-bar');
      bars.forEach((bar, idx) => {
        const wave = Math.sin(idx * 0.55 + Date.now() / 120) * 0.3 + 0.7;
        const h = Math.max(12, Math.min(100, Math.round(level * wave * 115)));
        bar.style.height = `${h}%`;
      });
    },
    cam.isSimulated
  );

  // Step 3: Record video + audio for configured duration (60s default)
  const recorderHandle = startMediaRecording({
    stream: cam.stream,
    durationSec,
    onTick: (elapsed, total) => {
      if (!state.activeSos || state.activeSos.id !== alertId) return;
      state.activeSos.elapsedSec = elapsed;
      const fill = document.getElementById('sosProgressFill');
      if (fill) fill.style.width = `${Math.min(100, Math.round((elapsed / total) * 100))}%`;
      const timerEl = document.getElementById('sosTimerText');
      if (timerEl) timerEl.textContent = `${formatTimerInline(elapsed)} / ${formatTimerInline(total)}`;
      const recPill = document.querySelector('.rec-pill');
      if (recPill) {
        recPill.innerHTML = `<span class="rec-dot"></span>REC ${formatTimerInline(elapsed)} / ${formatTimerInline(total)}`;
      }
    },
    onComplete: ({ url, elapsedSec }) => {
      stopMeter();
      cam.cleanup();
      mediaSession = null;

      if (!state.activeSos || state.activeSos.id !== alertId) return;
      state.activeSos.phase = 'completed';
      state.activeSos.elapsedSec = elapsedSec;
      state.activeSos.recordingUrl = url;
      if (url) {
        state.sessionVideos[alertId] = url;
      }

      recordHistoryEntry({
        id: alertId,
        timestamp: new Date().toISOString(),
        sourceLabel,
        triggerPhrase,
        status: 'Alert Sent',
        location,
        selectedCamera: cam.selectedCamera,
        recordedSec: elapsedSec,
        recipientCount: state.activeSos.recipients.length
      });

      render();
    }
  });

  mediaSession = {
    stream: cam.stream,
    cleanup: cam.cleanup,
    stopMeter,
    recorderHandle
  };
}

function stopSosRecordingEarly() {
  if (mediaSession?.recorderHandle) {
    mediaSession.recorderHandle.stop();
  }
}

function closeSosActive() {
  cleanupActiveMedia();
  state.activeSos = null;
  state.route = state.user ? 'main' : 'login';
  state.tab = 'home';
  render();
}

async function toggleVoiceGuard() {
  if (voiceController.isRunning()) {
    voiceController.stop();
    state.settings.voiceGuardEnabled = false;
    saveSettings(state.settings);
    if (state.wakeLockActive) {
      await releaseWakeLock();
      state.wakeLockActive = false;
    }
  } else {
    const started = voiceController.start();
    state.settings.voiceGuardEnabled = started;
    saveSettings(state.settings);
  }
  render();
}

function renderAppHeader() {
  const userLabel = state.user ? state.user.phone : 'Guest Mode';
  return `
    <header class="app-header">
      <div class="brand-row">
        <img src="./public/icon.svg" alt="SafeGuard" />
        <div>
          <h1 class="brand-name">SafeGuard SOS</h1>
          <div class="brand-meta">${userLabel} · Prototype</div>
        </div>
      </div>
      <div class="header-actions">
        ${
          state.voiceStatus === 'listening'
            ? `<span class="badge badge-success" title="Voice Guard Listening">${icons.mic(11)} Live</span>`
            : ''
        }
        <button type="button" class="icon-btn" id="logoutBtn" title="Log out">
          ${icons.logout(15)}
        </button>
      </div>
    </header>
  `;
}

function renderBottomNav() {
  const items = [
    { id: 'home', label: 'Home', icon: icons.home(18) },
    { id: 'contacts', label: 'Contacts', icon: icons.users(18) },
    { id: 'voice', label: 'Voice', icon: icons.mic(18) },
    { id: 'history', label: 'History', icon: icons.history(18) }
  ];
  return `
    <nav class="bottom-nav" aria-label="Main navigation">
      ${items
        .map(
          (item) => `
        <button type="button" class="nav-item ${state.tab === item.id ? 'active' : ''}" data-nav="${item.id}">
          ${item.icon}
          <span>${item.label}</span>
        </button>
      `
        )
        .join('')}
    </nav>
  `;
}

function renderShellContent() {
  if (state.route === 'splash') return renderSplashScreen();
  if (state.route === 'login') return renderLoginScreen(state);
  if (state.route === 'sos-active') {
    return `${renderAppHeader()}${renderSosActiveScreen(state.activeSos)}`;
  }

  let body = '';
  if (state.tab === 'home') body = renderHomeScreen(state);
  else if (state.tab === 'contacts') body = renderContactsPanel(state);
  else if (state.tab === 'voice') body = renderVoiceTriggersPanel(state);
  else body = renderHistoryPanel(state);

  return `${renderAppHeader()}${body}${renderBottomNav()}`;
}

function render() {
  const full = !state.settings.mobileFrame;
  root.innerHTML = `
    <div class="stage">
      <div class="stage-toolbar ${full ? 'full-width' : ''}">
        <span class="prototype-pill">${icons.shield(12)} Prototype · No 100 / 112 Connected</span>
        <button type="button" class="frame-toggle-btn" id="toggleFrameBtn">
          ${icons.smartphone(13)} ${full ? 'Phone Frame' : 'Full Width'}
        </button>
      </div>
      <div class="phone-shell ${full ? 'full-width' : ''}">
        <div class="phone-notch"><div class="phone-notch-pill"></div></div>
        ${renderShellContent()}
        ${renderSosCountdownModal(state.countdown)}
        ${renderClosedAppOverlay(state)}
      </div>
    </div>
  `;

  bindEvents();

  // Re-attach live camera stream if render refreshed during active recording
  if (state.route === 'sos-active' && state.activeSos?.phase === 'recording' && mediaSession?.stream) {
    const preview = document.getElementById('sosLivePreview');
    if (preview && preview.srcObject !== mediaSession.stream) {
      preview.srcObject = mediaSession.stream;
      preview.play().catch(() => undefined);
    }
  }
}

function bindEvents() {
  document.getElementById('toggleFrameBtn')?.addEventListener('click', () => {
    state.settings.mobileFrame = !state.settings.mobileFrame;
    saveSettings(state.settings);
    render();
  });

  // Splash
  document.getElementById('skipSplashBtn')?.addEventListener('click', finishSplash);

  // Login screen
  document.getElementById('enableLocationBtn')?.addEventListener('click', requestLocationAccess);
  document.getElementById('loginSosBtn')?.addEventListener('click', () =>
    startSosCountdown('SOS Button (Login Screen — No Login)')
  );

  document.getElementById('phoneForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('loginPhoneInput');
    const raw = (input?.value || '').trim();
    const digits = normalizePhoneDigits(raw);
    if (digits.length < 8) {
      state.otpFlow.phone = raw;
      state.otpFlow.error = 'Please enter a valid mobile number (at least 8 digits).';
      render();
      return;
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    state.otpFlow = { phone: raw, generatedOtp: otp, enteredOtp: '', error: '' };
    render();
  });

  document.getElementById('autoFillOtpBtn')?.addEventListener('click', () => {
    state.otpFlow.enteredOtp = state.otpFlow.generatedOtp;
    state.otpFlow.error = '';
    render();
  });

  document.getElementById('otpForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const entered = (document.getElementById('loginOtpInput')?.value || '').trim();
    if (entered !== state.otpFlow.generatedOtp) {
      state.otpFlow.enteredOtp = entered;
      state.otpFlow.error = 'Incorrect OTP. Use the prototype demo OTP shown above.';
      render();
      return;
    }
    state.user = { phone: state.otpFlow.phone, loggedInAt: new Date().toISOString() };
    saveUser(state.user);
    state.otpFlow = { phone: '', generatedOtp: '', enteredOtp: '', error: '' };
    state.route = 'main';
    state.tab = 'home';
    render();
  });

  // Header logout
  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    if (state.route === 'sos-active') {
      closeSosActive();
    }
    voiceController.stop();
    state.user = null;
    saveUser(null);
    state.route = 'login';
    render();
  });

  // Navigation buttons (bottom nav + home links)
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.getAttribute('data-nav');
      state.contactError = '';
      state.triggerError = '';
      render();
    });
  });

  // Home Screen
  document.getElementById('homeSosBtn')?.addEventListener('click', () =>
    startSosCountdown('SOS Button (Home Screen)')
  );
  document.getElementById('homeRefreshLocBtn')?.addEventListener('click', requestLocationAccess);
  document.getElementById('homeToggleVoiceBtn')?.addEventListener('click', toggleVoiceGuard);
  document.querySelectorAll('[data-duration]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.recordingDurationSec = Number(btn.getAttribute('data-duration')) || 60;
      saveSettings(state.settings);
      render();
    });
  });
  document.getElementById('homeOpenClosedSimBtn')?.addEventListener('click', () => {
    state.closedAppMode = true;
    if (!voiceController.isRunning()) {
      voiceController.start();
    }
    render();
  });

  // Countdown modal
  document.getElementById('cancelCountdownBtn')?.addEventListener('click', cancelSosCountdown);
  document.getElementById('proceedCountdownBtn')?.addEventListener('click', () => {
    if (!state.countdown) return;
    if (countdownTimerId) {
      clearInterval(countdownTimerId);
      countdownTimerId = null;
    }
    const meta = { ...state.countdown };
    state.countdown = null;
    launchActiveSos(meta.sourceLabel, meta.triggerPhrase);
  });

  // Active SOS screen
  document.getElementById('stopSosRecordingBtn')?.addEventListener('click', stopSosRecordingEarly);
  document.getElementById('closeSosActiveBtn')?.addEventListener('click', closeSosActive);

  // Contacts Panel
  document.getElementById('contactForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = (document.getElementById('contactNameInput')?.value || '').trim();
    const relation = document.getElementById('contactRelationInput')?.value || 'Family';
    const phone = (document.getElementById('contactPhoneInput')?.value || '').trim();

    if (!name || normalizePhoneDigits(phone).length < 7) {
      state.contactDraft = { ...state.contactDraft, name, relation, phone };
      state.contactError = 'Enter a name and a valid family/friend phone number (at least 7 digits).';
      render();
      return;
    }
    if (isBlockedOfficialNumber(phone)) {
      state.contactDraft = { ...state.contactDraft, name, relation, phone };
      state.contactError =
        'Official emergency numbers (100, 112, 911, etc.) are intentionally blocked in this prototype. Add family or friends only.';
      render();
      return;
    }

    if (state.contactDraft.id) {
      state.contacts = state.contacts.map((c) =>
        c.id === state.contactDraft.id ? { ...c, name, relation, phone } : c
      );
    } else {
      state.contacts = [...state.contacts, { id: createId('contact'), name, relation, phone }];
    }
    saveContacts(state.contacts);
    state.contactDraft = { id: '', name: '', relation: 'Family', phone: '' };
    state.contactError = '';
    render();
  });

  document.getElementById('cancelEditContactBtn')?.addEventListener('click', () => {
    state.contactDraft = { id: '', name: '', relation: 'Family', phone: '' };
    state.contactError = '';
    render();
  });

  document.querySelectorAll('[data-edit-contact]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-contact');
      const found = state.contacts.find((c) => c.id === id);
      if (found) {
        state.contactDraft = { ...found };
        state.contactError = '';
        render();
      }
    });
  });

  document.querySelectorAll('[data-delete-contact]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-delete-contact');
      state.contacts = state.contacts.filter((c) => c.id !== id);
      saveContacts(state.contacts);
      render();
    });
  });

  // Voice Guard Panel
  document.getElementById('toggleVoiceGuardBtn')?.addEventListener('click', toggleVoiceGuard);
  document.getElementById('enableNotifBtn')?.addEventListener('click', async () => {
    state.notificationPermission = await requestNotificationPermission();
    render();
  });
  document.getElementById('toggleWakeLockBtn')?.addEventListener('click', async () => {
    if (state.wakeLockActive) {
      await releaseWakeLock();
      state.wakeLockActive = false;
    } else {
      state.wakeLockActive = await requestWakeLock();
    }
    render();
  });

  document.getElementById('addTriggerForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('newTriggerInput');
    const phrase = (input?.value || '').trim().toLowerCase();
    if (phrase.length < 2) {
      state.triggerError = 'Enter a trigger phrase of at least 2 characters.';
      render();
      return;
    }
    if (state.triggers.some((t) => t.phrase.toLowerCase() === phrase)) {
      state.triggerError = `"${phrase}" is already in your trigger list.`;
      render();
      return;
    }
    state.triggers = [
      ...state.triggers,
      { id: createId('trig'), phrase, isDefault: false, enabled: true }
    ];
    saveTriggers(state.triggers);
    state.triggerError = '';
    render();
  });

  document.querySelectorAll('[data-toggle-trigger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-toggle-trigger');
      state.triggers = state.triggers.map((t) =>
        t.id === id ? { ...t, enabled: t.enabled === false } : t
      );
      saveTriggers(state.triggers);
      render();
    });
  });

  document.querySelectorAll('[data-delete-trigger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-delete-trigger');
      state.triggers = state.triggers.filter((t) => t.id !== id || t.isDefault);
      saveTriggers(state.triggers);
      render();
    });
  });

  document.getElementById('simSpeechForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = (document.getElementById('simSpeechInput')?.value || '').trim();
    if (text) {
      state.lastVerification = null;
      voiceController.simulateSpeech(text);
      render();
    }
  });

  document.querySelectorAll('[data-sim-phrase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const phrase = btn.getAttribute('data-sim-phrase');
      state.lastVerification = null;
      voiceController.simulateSpeech(phrase);
      render();
    });
  });

  document.getElementById('voiceOpenClosedSimBtn')?.addEventListener('click', () => {
    state.closedAppMode = true;
    if (!voiceController.isRunning()) {
      voiceController.start();
    }
    render();
  });

  // Closed-App Simulator Overlay
  document.querySelectorAll('[data-closed-sim-phrase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const phrase = btn.getAttribute('data-closed-sim-phrase');
      voiceController.simulateSpeech(phrase);
    });
  });
  document.getElementById('exitClosedAppBtn')?.addEventListener('click', () => {
    state.closedAppMode = false;
    render();
  });

  // History Panel
  document.getElementById('clearHistoryBtn')?.addEventListener('click', () => {
    state.history = [];
    saveHistory([]);
    render();
  });
}

// Bootstrap
registerServiceWorker();
initLocationStatus();
startSplash();
