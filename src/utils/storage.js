const STORAGE_KEYS = {
  user: 'safeguard_user_v1',
  contacts: 'safeguard_contacts_v1',
  triggers: 'safeguard_triggers_v1',
  history: 'safeguard_history_v1',
  settings: 'safeguard_settings_v1'
};

export const BLOCKED_OFFICIAL_NUMBERS = new Set([
  '100',
  '101',
  '102',
  '104',
  '108',
  '110',
  '112',
  '181',
  '911',
  '999',
  '1091',
  '1098',
  '1930'
]);

export const DEFAULT_TRIGGERS = [
  { id: 'default-save-me', phrase: 'save me', isDefault: true, enabled: true },
  { id: 'default-help-me', phrase: 'help me', isDefault: true, enabled: true }
];

export const DEFAULT_CONTACTS = [
  {
    id: 'sample-mom',
    name: 'Mom (Sample)',
    relation: 'Family',
    phone: '+91 00000 00001'
  },
  {
    id: 'sample-friend',
    name: 'Best Friend (Sample)',
    relation: 'Friend',
    phone: '+91 00000 00002'
  }
];

export const DEFAULT_SETTINGS = {
  recordingDurationSec: 60,
  voiceGuardEnabled: false,
  countdownSeconds: 5,
  mobileFrame: true,
  simulateFallbackOnDenied: true
};

export function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D+/g, '');
}

export function isBlockedOfficialNumber(phone) {
  const digits = normalizePhoneDigits(phone);
  if (!digits) return false;
  return BLOCKED_OFFICIAL_NUMBERS.has(digits);
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function loadUser() {
  return readJson(STORAGE_KEYS.user, null);
}

export function saveUser(user) {
  if (!user) {
    localStorage.removeItem(STORAGE_KEYS.user);
    return;
  }
  writeJson(STORAGE_KEYS.user, user);
}

export function loadContacts() {
  const stored = readJson(STORAGE_KEYS.contacts, null);
  if (Array.isArray(stored)) return stored;
  writeJson(STORAGE_KEYS.contacts, DEFAULT_CONTACTS);
  return [...DEFAULT_CONTACTS];
}

export function saveContacts(contacts) {
  writeJson(STORAGE_KEYS.contacts, contacts);
}

export function loadTriggers() {
  const stored = readJson(STORAGE_KEYS.triggers, null);
  if (Array.isArray(stored) && stored.length > 0) {
    // Guarantee default triggers always remain present
    const existingIds = new Set(stored.map((t) => t.id));
    const merged = [...stored];
    for (const def of DEFAULT_TRIGGERS) {
      if (!existingIds.has(def.id)) merged.unshift({ ...def });
    }
    return merged;
  }
  writeJson(STORAGE_KEYS.triggers, DEFAULT_TRIGGERS);
  return DEFAULT_TRIGGERS.map((t) => ({ ...t }));
}

export function saveTriggers(triggers) {
  writeJson(STORAGE_KEYS.triggers, triggers);
}

export function loadHistory() {
  const stored = readJson(STORAGE_KEYS.history, []);
  return Array.isArray(stored) ? stored : [];
}

export function saveHistory(history) {
  writeJson(STORAGE_KEYS.history, history.slice(0, 50));
}

export function loadSettings() {
  const stored = readJson(STORAGE_KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...(stored || {}) };
}

export function saveSettings(settings) {
  writeJson(STORAGE_KEYS.settings, settings);
}

export function createId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
