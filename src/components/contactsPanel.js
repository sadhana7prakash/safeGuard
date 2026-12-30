import { icons } from './icons.js';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderContactsPanel(state) {
  const { contacts, contactDraft, contactError } = state;
  const editing = Boolean(contactDraft?.id);

  const listHtml =
    contacts.length > 0
      ? contacts
          .map(
            (c) => `
          <div class="contact-row">
            <div class="contact-info">
              <div class="contact-name">
                ${escapeHtml(c.name)}
                <span class="badge badge-info">${escapeHtml(c.relation)}</span>
              </div>
              <div class="contact-phone">${icons.phone(11)} ${escapeHtml(c.phone)}</div>
            </div>
            <div class="row-actions">
              <button type="button" class="icon-btn" title="Edit contact" data-edit-contact="${c.id}">
                ${icons.edit(14)}
              </button>
              <button type="button" class="icon-btn" title="Delete contact" data-delete-contact="${c.id}" style="color:#fca5a5;">
                ${icons.trash(14)}
              </button>
            </div>
          </div>
        `
          )
          .join('')
      : `<div class="empty-state">No family or friends added yet. Add at least one trusted contact above.</div>`;

  return `
    <div class="screen-scroll">
      <div class="notice-banner info">
        ${icons.users(15)}
        <div>
          Add phone numbers of your <strong>family and friends</strong> only. Official emergency numbers (<strong>100, 112, 911</strong>, etc.) are intentionally blocked in this prototype.
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${editing ? icons.edit(15) : icons.plus(15)} ${editing ? 'Edit Trusted Contact' : 'Add Family / Friend'}</h3>
          ${editing ? `<button type="button" class="btn btn-ghost btn-sm" id="cancelEditContactBtn">Cancel</button>` : ''}
        </div>

        <form id="contactForm" class="list-stack" style="gap:9px;">
          <div>
            <label class="field-label" for="contactNameInput">Full Name</label>
            <input
              id="contactNameInput"
              class="input"
              type="text"
              placeholder="e.g., Mom, Sister, Rahul"
              value="${escapeHtml(contactDraft?.name || '')}"
              required
            />
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div>
              <label class="field-label" for="contactRelationInput">Relationship</label>
              <select id="contactRelationInput" class="select">
                ${['Family', 'Parent', 'Sibling', 'Friend', 'Partner', 'Roommate', 'Neighbor']
                  .map(
                    (rel) =>
                      `<option value="${rel}" ${(contactDraft?.relation || 'Family') === rel ? 'selected' : ''}>${rel}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="field-label" for="contactPhoneInput">Phone Number</label>
              <input
                id="contactPhoneInput"
                class="input"
                type="tel"
                placeholder="+91 98765 43210"
                value="${escapeHtml(contactDraft?.phone || '')}"
                required
              />
            </div>
          </div>

          ${contactError ? `<p class="error-text">${escapeHtml(contactError)}</p>` : ''}

          <button type="submit" class="btn btn-primary btn-block">
            ${editing ? icons.checkCircle(15) : icons.plus(15)} ${editing ? 'Update Contact' : 'Save Contact'}
          </button>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.phone(15)} Saved Trusted Contacts</h3>
          <span class="badge badge-neutral">${contacts.length} total</span>
        </div>
        <div class="list-stack">
          ${listHtml}
        </div>
      </div>
    </div>
  `;
}
