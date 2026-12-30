import { icons } from './icons.js';

export function renderLoginScreen(state) {
  const { locationStatus, locationError, otpFlow, contacts } = state;

  const locBadge =
    locationStatus === 'granted'
      ? `<span class="badge badge-success">${icons.checkCircle(12)} Location Enabled</span>`
      : locationStatus === 'denied'
        ? `<span class="badge badge-warning">${icons.alertTriangle(12)} Blocked (Demo fallback ready)</span>`
        : `<span class="badge badge-neutral">${icons.mapPin(12)} Not Enabled</span>`;

  return `
    <div class="screen-scroll">
      <div style="text-align:center; padding-top:4px;">
        <div style="display:inline-flex; align-items:center; gap:8px;">
          <img src="./public/icon.svg" alt="SafeGuard SOS" style="width:34px;height:34px;border-radius:10px;" />
          <div style="text-align:left;">
            <div style="font-size:18px;font-weight:800;line-height:1.1;">SafeGuard SOS</div>
            <div style="font-size:11px;color:var(--text-muted);">Prototype · No 100 / 112 integration</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.mapPin(15)} Enable Location First</h3>
          ${locBadge}
        </div>
        <p class="card-desc">
          Allow location access so SOS alerts can attach your current GPS coordinates for your ${contacts.length} saved family &amp; friends contact${contacts.length === 1 ? '' : 's'}.
        </p>
        ${locationError ? `<p class="error-text">${locationError}</p>` : ''}
        <button type="button" class="btn btn-outline btn-sm btn-block" id="enableLocationBtn">
          ${icons.mapPin(14)} ${locationStatus === 'granted' ? 'Refresh Location Access' : 'Enable Location Access'}
        </button>
      </div>

      <!-- Center SOS button available EVEN WITHOUT LOGGING IN -->
      <div class="sos-center-zone" style="padding:8px 0;">
        <div class="sos-ring-container compact">
          <div class="sos-pulse"></div>
          <div class="sos-pulse second"></div>
          <button type="button" class="sos-main-btn" id="loginSosBtn" aria-label="Trigger SOS Alert without login">
            <span class="sos-main-label">SOS</span>
            <span class="sos-main-sub">No Login Needed</span>
          </button>
        </div>
        <p class="sos-caption">
          Emergency? Press <strong>SOS</strong> immediately even without logging in. A 5-second cancel countdown starts first.
        </p>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.phone(15)} Login with Mobile &amp; OTP</h3>
          <span class="badge badge-info">Prototype OTP</span>
        </div>

        <form id="phoneForm" class="list-stack" style="gap:9px;">
          <div>
            <label class="field-label" for="loginPhoneInput">Mobile Number</label>
            <input
              id="loginPhoneInput"
              class="input"
              type="tel"
              placeholder="e.g., 9876543210"
              value="${otpFlow.phone || ''}"
              required
            />
          </div>
          ${otpFlow.error && !otpFlow.generatedOtp ? `<p class="error-text">${otpFlow.error}</p>` : ''}
          <button type="submit" class="btn btn-primary btn-block">
            ${otpFlow.generatedOtp ? 'Resend OTP' : 'Generate OTP'}
          </button>
        </form>

        ${
          otpFlow.generatedOtp
            ? `
          <div class="divider"></div>
          <div class="otp-toast">
            <div>
              <div style="font-size:11px;color:#bae6fd;font-weight:600;">PROTOTYPE DEMO OTP</div>
              <div class="otp-code">${otpFlow.generatedOtp}</div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="autoFillOtpBtn">Auto-fill</button>
          </div>
          <form id="otpForm" class="list-stack" style="gap:9px;">
            <div>
              <label class="field-label" for="loginOtpInput">Enter 6-Digit OTP</label>
              <input
                id="loginOtpInput"
                class="input"
                type="text"
                inputmode="numeric"
                maxlength="6"
                placeholder="Enter 6-digit OTP"
                value="${otpFlow.enteredOtp || ''}"
                required
              />
            </div>
            ${otpFlow.error ? `<p class="error-text">${otpFlow.error}</p>` : ''}
            <button type="submit" class="btn btn-success btn-block">
              ${icons.checkCircle(15)} Verify OTP &amp; Continue
            </button>
          </form>
        `
            : ''
        }
      </div>

      <div class="notice-banner warning">
        ${icons.alertTriangle(15)}
        <div>
          <strong>Prototype Notice:</strong> Official emergency numbers (100, 112, etc.) are intentionally disabled. Alerts are simulated only for your Family &amp; Friends contacts.
        </div>
      </div>
    </div>
  `;
}
