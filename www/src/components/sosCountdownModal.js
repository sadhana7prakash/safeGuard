import { icons } from './icons.js';

export function renderSosCountdownModal(countdown) {
  if (!countdown) return '';
  const total = countdown.total || 5;
  const remaining = Math.max(0, countdown.remaining);
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - remaining / total);

  return `
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="SOS Alert Countdown">
      <div class="countdown-card">
        <span class="badge badge-danger">${icons.alertTriangle(12)} Sending SOS Alert</span>
        <div style="font-size:13px;color:var(--text-muted);">
          Trigger: <strong style="color:var(--text);">${countdown.sourceLabel}</strong>
        </div>

        <div class="countdown-ring-wrap">
          <svg viewBox="0 0 144 144">
            <circle cx="72" cy="72" r="${radius}" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="10"/>
            <circle
              cx="72"
              cy="72"
              r="${radius}"
              fill="none"
              stroke="#ef4444"
              stroke-width="10"
              stroke-linecap="round"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${offset}"
            />
          </svg>
          <div class="countdown-num">${remaining}</div>
        </div>

        <p class="card-desc">
          Pressed by mistake? Tap <strong>Cancel</strong> before the timer ends. Otherwise GPS + video/audio alert starts automatically.
        </p>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;">
          <button type="button" class="btn btn-outline" id="cancelCountdownBtn">
            ${icons.x(15)} Cancel
          </button>
          <button type="button" class="btn btn-danger" id="proceedCountdownBtn">
            Send Now
          </button>
        </div>
      </div>
    </div>
  `;
}
