export function normalizeSpeechText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Verifies recognized speech text against all enabled trigger phrases.
 */
export function verifyTranscriptAgainstTriggers(rawText, triggers = []) {
  const normalizedText = normalizeSpeechText(rawText);
  if (!normalizedText) {
    return { matched: false, trigger: null, normalizedText: '' };
  }

  const activeTriggers = triggers.filter((t) => t.enabled !== false && normalizeSpeechText(t.phrase));

  for (const trigger of activeTriggers) {
    const phrase = normalizeSpeechText(trigger.phrase);
    const regex = new RegExp(`(?:^|\\s)${escapeRegex(phrase)}(?:$|\\s)`);
    if (regex.test(normalizedText) || normalizedText.includes(phrase)) {
      return {
        matched: true,
        trigger: trigger.phrase,
        normalizedText
      };
    }
  }

  return {
    matched: false,
    trigger: null,
    normalizedText
  };
}

export function isSpeechRecognitionSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function createVoiceGuardController({
  getTriggers,
  onTranscript,
  onMatch,
  onStatusChange,
  onError
}) {
  const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let shouldRun = false;
  let lastTriggerAt = 0;

  const setStatus = (status, detail = '') => {
    if (typeof onStatusChange === 'function') onStatusChange(status, detail);
  };

  const handleResultText = (text, isFinal) => {
    const check = verifyTranscriptAgainstTriggers(text, getTriggers());
    if (typeof onTranscript === 'function') onTranscript(text, isFinal, check);
    if (check.matched) {
      const now = Date.now();
      // Cooldown prevents duplicate rapid re-triggers from the same sentence
      if (now - lastTriggerAt > 4500) {
        lastTriggerAt = now;
        if (typeof onMatch === 'function') {
          onMatch(check);
        }
      }
    }
  };

  function start() {
    if (!SpeechCtor) {
      setStatus('unsupported', 'Web Speech API not supported in this browser. Use Chrome/Edge or the phrase tester below.');
      return false;
    }

    if (shouldRun && recognition) return true;
    shouldRun = true;

    try {
      recognition = new SpeechCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setStatus('listening', 'Listening for trigger words...');
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const part = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += ` ${part}`;
          } else {
            interim += ` ${part}`;
          }
        }
        const combined = `${finalText} ${interim}`.trim();
        if (combined) {
          handleResultText(combined, Boolean(finalText.trim()));
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'aborted') {
          return;
        }
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          shouldRun = false;
          setStatus('error', 'Microphone permission denied. Allow mic access or use the phrase tester.');
        } else {
          setStatus('warning', `Speech recognizer notice: ${event.error}`);
        }
        if (typeof onError === 'function') onError(event.error);
      };

      recognition.onend = () => {
        if (shouldRun) {
          setTimeout(() => {
            if (!shouldRun) return;
            try {
              recognition.start();
            } catch {
              // Wait for next user toggle if restart blocked
            }
          }, 300);
        } else {
          setStatus('stopped', 'Voice Guard paused');
        }
      };

      recognition.start();
      return true;
    } catch (err) {
      shouldRun = false;
      setStatus('error', err?.message || 'Unable to start speech recognition.');
      return false;
    }
  }

  function stop() {
    shouldRun = false;
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
      recognition = null;
    }
    setStatus('stopped', 'Voice Guard paused');
  }

  return {
    start,
    stop,
    isRunning: () => shouldRun,
    simulateSpeech: (text) => handleResultText(text, true)
  };
}

let wakeLockSentinel = null;

export async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return false;
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock() {
  if (!wakeLockSentinel) return;
  try {
    await wakeLockSentinel.release();
  } catch {
    // Ignore
  }
  wakeLockSentinel = null;
}

export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function showAlertNotification(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready
        .then((reg) =>
          reg.showNotification(title, {
            body,
            icon: '/public/icon.svg',
            badge: '/public/icon.svg',
            vibrate: [200, 100, 200],
            tag: 'safeguard-sos-alert'
          })
        )
        .catch(() => undefined);
    } else {
      new Notification(title, { body, icon: '/public/icon.svg' });
    }
  } catch {
    // Ignore notification restrictions
  }
}

export function playCountdownBeep(isFinal = false) {
  try {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    const ctx = new AudioContextCtor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = isFinal ? 920 : 620;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (isFinal ? 0.25 : 0.1));
    setTimeout(() => ctx.close().catch(() => undefined), 350);
  } catch {
    // Ignore autoplay errors
  }
}
