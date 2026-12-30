import { icons } from './icons.js';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderClosedAppOverlay(state) {
  if (!state.closedAppMode) return '';
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
  const activeCount = state.triggers.filter((t) => t.enabled !== false).length;

  return `
    <div class="lockscreen-overlay" role="dialog" aria-label="Simulated Closed App Lock Screen">
      <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-muted);">
        ${icons.lock(13)} Simulated Phone Locked · App Closed
      </div>

      <div>
        <div class="lock-clock">${timeStr}</div>
        <div class="lock-date">${dateStr}</div>
      </div>

      <div class="lock-daemon-card">
        <div style="display:flex;align-items:center;justify-content:center;gap:6px;color:#6ee7b7;font-size:12.5px;font-weight:700;">
          ${icons.mic(14)} Background Voice Guard Active (${activeCount} trigger${activeCount === 1 ? '' : 's'})
        </div>
        <p class="tiny-note" style="color:#cbd5e1;">
          Say <strong>"save me"</strong> or <strong>"help me"</strong> (or any custom phrase) while the app is closed. SafeGuard auto-wakes and triggers SOS + location + 1-min recording.
        </p>
        ${
          state.lastTranscript
            ? `<div style="font-size:11.5px;color:#bae6fd;background:rgba(56,189,248,0.12);padding:6px 10px;border-radius:8px;">
                Heard: "${escapeHtml(state.lastTranscript)}"
              </div>`
            : ''
        }
        <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:4px;">
          <button type="button" class="btn btn-danger btn-sm" data-closed-sim-phrase="help me">
            Simulate "help me"
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-closed-sim-phrase="save me">
            Simulate "save me"
          </button>
        </div>
      </div>

      <div style="width:100%;display:flex;flex-direction:column;gap:8px;">
        <button type="button" class="btn btn-outline btn-block" id="exitClosedAppBtn">
          Unlock &amp; Return to SafeGuard App
        </button>
        <p class="tiny-note">
          Prototype Note: Real closed-app mic listening on Android requires a native foreground service (see <code>native-background-reference/</code>).
        </p>
      </div>
    </div>
  `;
}
