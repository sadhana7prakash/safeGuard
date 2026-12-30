import { icons } from './icons.js';
import { isSpeechRecognitionSupported } from '../utils/voiceGuard.js';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderVoiceTriggersPanel(state) {
  const {
    triggers,
    triggerError,
    voiceStatus,
    voiceDetail,
    lastTranscript,
    lastVerification,
    wakeLockActive,
    notificationPermission
  } = state;

  const supported = isSpeechRecognitionSupported();
  const isListening = voiceStatus === 'listening';

  const chipsHtml = triggers
    .map(
      (t) => `
      <span class="phrase-chip ${t.isDefault ? 'default' : ''} ${t.enabled === false ? 'disabled' : ''}">
        <button type="button" class="chip-btn" title="Toggle active" data-toggle-trigger="${t.id}">
          ${t.enabled === false ? icons.micOff(12) : icons.checkCircle(12)}
        </button>
        <span>"${escapeHtml(t.phrase)}"</span>
        ${t.isDefault ? `<span style="font-size:10px;color:#7dd3fc;">DEFAULT</span>` : `<button type="button" class="chip-btn" title="Remove phrase" data-delete-trigger="${t.id}">${icons.x(12)}</button>`}
      </span>
    `
    )
    .join('');

  return `
    <div class="screen-scroll">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${isListening ? icons.mic(15) : icons.micOff(15)} Voice Recognition Guard</h3>
          <span class="badge ${isListening ? 'badge-success' : voiceStatus === 'error' || voiceStatus === 'unsupported' ? 'badge-warning' : 'badge-neutral'}">
            ${isListening ? 'Listening Live' : voiceStatus === 'unsupported' ? 'No Web Speech' : voiceStatus === 'error' ? 'Mic Error' : 'Paused'}
          </span>
        </div>
        <p class="card-desc">
          Continuously converts speech to text and verifies if it matches <strong>"save me"</strong>, <strong>"help me"</strong>, or any custom word you add.
        </p>
        ${voiceDetail ? `<p class="tiny-note" style="color:${isListening ? '#6ee7b7' : '#cbd5e1'};">${escapeHtml(voiceDetail)}</p>` : ''}

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn ${isListening ? 'btn-danger' : 'btn-success'} btn-sm" id="toggleVoiceGuardBtn">
            ${isListening ? icons.micOff(14) : icons.mic(14)} ${isListening ? 'Stop Listening' : 'Start Listening'}
          </button>
          <button type="button" class="btn btn-outline btn-sm" id="enableNotifBtn">
            ${icons.bell(14)} ${notificationPermission === 'granted' ? 'Alerts Allowed' : 'Allow Alerts'}
          </button>
        </div>

        <div>
          <label class="field-label">Live Speech-to-Text Transcript &amp; Verification</label>
          <div class="transcript-box ${lastVerification?.matched ? 'matched' : ''}" id="liveTranscriptBox">
            ${
              lastTranscript
                ? `<div>"${escapeHtml(lastTranscript)}"</div>
                   <div style="margin-top:5px;font-size:11px;font-weight:700;color:${lastVerification?.matched ? '#fca5a5' : '#94a3b8'};">
                     ${lastVerification?.matched ? `✓ MATCHED TRIGGER WORD: "${escapeHtml(lastVerification.trigger)}" → SOS triggered!` : 'Verified: No trigger phrase detected.'}
                   </div>`
                : `<span style="color:var(--text-dim);">Start listening and speak, or use the quick voice simulator below...</span>`
            }
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
          <span style="color:var(--text-muted);">Keep screen awake while listening</span>
          <button type="button" class="btn btn-outline btn-sm" id="toggleWakeLockBtn">
            ${wakeLockActive ? 'Wake Lock ON' : 'Wake Lock OFF'}
          </button>
        </div>

        ${
          !supported
            ? `<div class="notice-banner warning">${icons.alertTriangle(14)} <div>This browser lacks Web Speech API. Open in <strong>Chrome or Edge</strong> for live microphone recognition, or use the phrase verifier below.</div></div>`
            : ''
        }
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.shield(15)} Trigger Words &amp; Phrases</h3>
          <span class="badge badge-info">${triggers.filter((t) => t.enabled !== false).length} active</span>
        </div>
        <div class="chip-row">
          ${chipsHtml}
        </div>
        <form id="addTriggerForm" class="input-row">
          <input
            id="newTriggerInput"
            class="input"
            type="text"
            placeholder="Add custom phrase (e.g., i am unsafe)"
            required
          />
          <button type="submit" class="btn btn-primary btn-sm" style="white-space:nowrap;">
            ${icons.plus(14)} Add
          </button>
        </form>
        ${triggerError ? `<p class="error-text">${escapeHtml(triggerError)}</p>` : ''}
        <p class="tiny-note">Tap any chip icon to toggle it on/off. "save me" and "help me" are default phrases.</p>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.play(15)} Test Speech Verification</h3>
        </div>
        <p class="card-desc">Simulate a spoken sentence through the exact same speech-to-text matcher used by the microphone:</p>
        <form id="simSpeechForm" class="input-row">
          <input id="simSpeechInput" class="input" type="text" placeholder='Type e.g. "please help me now"' />
          <button type="submit" class="btn btn-outline btn-sm">Test</button>
        </form>
        <div class="chip-row">
          <button type="button" class="btn btn-outline btn-sm" data-sim-phrase="please help me right now">"please help me"</button>
          <button type="button" class="btn btn-outline btn-sm" data-sim-phrase="save me">"save me"</button>
          <button type="button" class="btn btn-outline btn-sm" data-sim-phrase="what time is it">"what time is it"</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.lock(15)} App-Closed / Background Mode</h3>
        </div>
        <p class="card-desc">
          Mobile browsers block microphone access once a tab is completely closed. For this prototype, launch the <strong>Closed-App Lock-Screen Simulator</strong> below to demo saying <strong>"save me"</strong> or <strong>"help me"</strong> and auto-waking SOS mode.
        </p>
        <button type="button" class="btn btn-danger btn-sm btn-block" id="voiceOpenClosedSimBtn">
          ${icons.lock(14)} Open Closed-App Lock-Screen Simulator
        </button>
        <p class="tiny-note">
          Real Android background code blueprint included in <code>native-background-reference/AndroidVoiceGuardService.kt</code>.
        </p>
      </div>
    </div>
  `;
}
