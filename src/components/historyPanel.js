import { icons } from './icons.js';
import { buildMapLinks, formatCoords } from '../utils/location.js';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderHistoryPanel(state) {
  const { history, sessionVideos } = state;

  const listHtml =
    history.length > 0
      ? history
          .map((item) => {
            const links = buildMapLinks(item.location);
            const hasSessionVideo = Boolean(sessionVideos[item.id]);
            const statusClass = item.status === 'Cancelled' ? 'badge-warning' : 'badge-success';
            return `
              <div class="card" style="padding:12px;gap:8px;background:var(--bg-input);">
                <div class="card-header">
                  <div style="font-size:13px;font-weight:700;">${escapeHtml(item.sourceLabel)}</div>
                  <span class="badge ${statusClass}">${escapeHtml(item.status)}</span>
                </div>
                <div class="tiny-note">${new Date(item.timestamp).toLocaleString()}</div>
                ${
                  item.status !== 'Cancelled'
                    ? `
                  <div style="font-size:12px;color:var(--text-muted);display:flex;flex-direction:column;gap:3px;">
                    <div><strong>Location:</strong> ${item.location ? formatCoords(item.location) : 'Not captured'} ${item.location?.simulated ? '(Demo)' : ''}</div>
                    <div><strong>Camera:</strong> ${escapeHtml(item.selectedCamera || 'N/A')} · ${item.recordedSec || 0}s clip</div>
                    <div><strong>Contacts:</strong> ${item.recipientCount ?? 0} family/friends notified (simulated)</div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${
                      links
                        ? `<a class="btn btn-outline btn-sm" style="text-decoration:none;" href="${links.googleMaps}" target="_blank" rel="noopener noreferrer">${icons.externalLink(12)} Map</a>`
                        : ''
                    }
                    ${
                      hasSessionVideo
                        ? `<a class="btn btn-primary btn-sm" style="text-decoration:none;" href="${sessionVideos[item.id]}" download="safeguard-${item.id}.webm">${icons.download(12)} Video</a>`
                        : `<span class="tiny-note" style="align-self:center;">Clip saved in current session only</span>`
                    }
                  </div>
                `
                    : `<div class="tiny-note">Alert was cancelled during the 5-second countdown. No video or location sent.</div>`
                }
              </div>
            `;
          })
          .join('')
      : `<div class="empty-state">No SOS alerts recorded yet. Press the SOS button or test a voice trigger word to create a prototype log.</div>`;

  return `
    <div class="screen-scroll">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.history(15)} Prototype Alert History</h3>
          ${
            history.length > 0
              ? `<button type="button" class="btn btn-ghost btn-sm" id="clearHistoryBtn" style="color:#fca5a5;">${icons.trash(13)} Clear</button>`
              : ''
          }
        </div>
        <p class="card-desc">
          Stores local prototype logs of triggered and cancelled SOS alerts. No official authorities (100/112) are ever contacted.
        </p>
      </div>

      <div class="list-stack">
        ${listHtml}
      </div>
    </div>
  `;
}
