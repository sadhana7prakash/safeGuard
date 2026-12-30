import { icons } from './icons.js';
import { buildMapLinks, formatCoords } from '../utils/location.js';

function formatTimer(sec) {
  const safe = Math.max(0, Math.floor(sec || 0));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderSosActiveScreen(sos) {
  if (!sos) return '';
  const links = buildMapLinks(sos.location);
  const duration = sos.durationSec || 60;
  const elapsed = Math.min(duration, sos.elapsedSec || 0);
  const pct = Math.min(100, Math.round((elapsed / duration) * 100));
  const isRecording = sos.phase === 'recording';
  const isPreparing = sos.phase === 'preparing';
  const isCompleted = sos.phase === 'completed';

  const barsHtml = Array.from({ length: 16 })
    .map((_, i) => `<div class="meter-bar" data-bar-index="${i}"></div>`)
    .join('');

  const recipientsHtml =
    sos.recipients && sos.recipients.length > 0
      ? sos.recipients
          .map(
            (r) => `
          <div class="contact-row" style="padding:8px 10px;">
            <div class="contact-info">
              <div class="contact-name">${escapeHtml(r.name)} <span class="badge badge-neutral">${escapeHtml(r.relation)}</span></div>
              <div class="contact-phone">${escapeHtml(r.phone)}</div>
            </div>
            <span class="badge badge-success">${icons.checkCircle(11)} ${isCompleted ? 'Clip Ready' : 'Alert Sent'}</span>
          </div>
        `
          )
          .join('')
      : `<p class="card-desc">No saved Family &amp; Friends contacts yet. Alert logged locally in prototype History.</p>`;

  return `
    <div class="screen-scroll">
      <div class="sos-sent-banner">
        <div style="color:#34d399;flex-shrink:0;">${icons.checkCircle(22)}</div>
        <div>
          <strong>The alert signal has been sent</strong>
          <span>
            Prototype dispatch complete · Trigger: ${escapeHtml(sos.sourceLabel)} · No official numbers (100/112) contacted.
          </span>
        </div>
      </div>

      <div class="card" style="padding:12px;">
        <div class="card-header">
          <h3 class="card-title">${icons.camera(15)} Live Video &amp; Audio Evidence</h3>
          <span class="badge ${isRecording ? 'badge-danger' : isCompleted ? 'badge-success' : 'badge-info'}">
            ${isRecording ? 'RECORDING' : isCompleted ? 'COMPLETED' : 'STARTING'}
          </span>
        </div>

        <div class="video-stage">
          ${
            isCompleted && sos.recordingUrl
              ? `<video id="sosPlaybackVideo" src="${sos.recordingUrl}" controls playsinline></video>`
              : `<video id="sosLivePreview" autoplay muted playsinline></video>`
          }
          ${
            !isCompleted
              ? `
            <div class="video-overlay-top">
              <span class="rec-pill">
                <span class="rec-dot"></span>
                ${isPreparing ? 'INIT...' : `REC ${formatTimer(elapsed)} / ${formatTimer(duration)}`}
              </span>
              <span class="camera-pill" id="sosCameraBadge">${escapeHtml(sos.selectedCamera || 'Checking...')}</span>
            </div>
          `
              : ''
          }
        </div>

        <div class="progress-track">
          <div class="progress-fill" id="sosProgressFill" style="width:${isCompleted ? 100 : pct}%;"></div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="font-size:11.5px;color:var(--text-muted);display:flex;align-items:center;gap:5px;">
            ${icons.mic(13)} <span id="sosAudioStatus">${isCompleted ? 'Audio captured in clip' : sos.isSimulated ? 'Simulated audio waveform' : 'Microphone recording active'}</span>
          </div>
          <span style="font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums;" id="sosTimerText">
            ${formatTimer(elapsed)} / ${formatTimer(duration)}
          </span>
        </div>

        ${
          !isCompleted
            ? `<div class="meter-bars" id="sosAudioMeter" aria-label="Audio level visualizer">${barsHtml}</div>`
            : ''
        }

        <div class="notice-banner info" style="padding:8px 10px;">
          ${icons.camera(14)}
          <div id="sosCameraDiagnostic">${escapeHtml(sos.cameraStatus || 'Checking rear camera brightness before switching to selfie if dark...')}</div>
        </div>

        <div style="display:flex;gap:8px;">
          ${
            isRecording || isPreparing
              ? `<button type="button" class="btn btn-outline btn-sm btn-block" id="stopSosRecordingBtn">${icons.x(14)} Stop &amp; Save Early</button>`
              : `
                ${
                  sos.recordingUrl
                    ? `<a class="btn btn-primary btn-sm" style="flex:1;text-decoration:none;" href="${sos.recordingUrl}" download="safeguard-sos-${sos.id}.webm">${icons.download(14)} Download Video</a>`
                    : ''
                }
                <button type="button" class="btn btn-success btn-sm" style="flex:1;" id="closeSosActiveBtn">${icons.checkCircle(14)} Done / Home</button>
              `
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.mapPin(15)} Captured GPS Location</h3>
          <span class="badge ${sos.location?.simulated ? 'badge-warning' : 'badge-success'}">
            ${sos.location ? (sos.location.simulated ? 'Demo Coords' : 'Live GPS') : 'Capturing...'}
          </span>
        </div>
        <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;font-weight:700;">
          ${sos.location ? formatCoords(sos.location) : 'Acquiring coordinates...'}
        </div>
        ${sos.location?.note ? `<p class="tiny-note">${escapeHtml(sos.location.note)}${sos.location.accuracy ? ` · Accuracy ~${sos.location.accuracy}m` : ''}</p>` : ''}
        ${
          links
            ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a class="btn btn-outline btn-sm" style="text-decoration:none;" href="${links.openStreetMap}" target="_blank" rel="noopener noreferrer">
              ${icons.externalLink(12)} OpenStreetMap
            </a>
            <a class="btn btn-outline btn-sm" style="text-decoration:none;" href="${links.googleMaps}" target="_blank" rel="noopener noreferrer">
              ${icons.externalLink(12)} Google Maps
            </a>
          </div>
        `
            : ''
        }
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.users(15)} Family &amp; Friends Notified (Simulated)</h3>
          <span class="badge badge-neutral">${sos.recipients?.length || 0}</span>
        </div>
        <div class="list-stack" style="gap:7px;">
          ${recipientsHtml}
        </div>
        <p class="tiny-note">
          Simulated SMS Preview: "SOS Alert! I may be in danger. My location: ${links ? links.googleMaps : 'Pending...'}. Video/audio evidence is being recorded."
        </p>
      </div>
    </div>
  `;
}
