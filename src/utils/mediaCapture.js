const DARK_LUMINANCE_THRESHOLD = 18; // 0-255 average brightness below this counts as "complete black / too dark"

function pickSupportedMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4'
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function stopStreamTracks(stream) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore cleanup errors
    }
  }
}

async function measureStreamLuminance(stream, samples = 3) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = stream;

  await new Promise((resolve) => {
    const timeoutId = setTimeout(resolve, 1400);
    video.onloadedmetadata = () => {
      video.play().catch(() => undefined).finally(() => {
        clearTimeout(timeoutId);
        resolve();
      });
    };
  });

  // Give camera auto-exposure a brief moment to settle
  await new Promise((resolve) => setTimeout(resolve, 350));

  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 54;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;

  let total = 0;
  for (let i = 0; i < samples; i += 1) {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let frameSum = 0;
    const pixelCount = data.length / 4;
    for (let p = 0; p < data.length; p += 4) {
      // Perceived luminance (Rec. 601)
      frameSum += 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    }
    total += frameSum / pixelCount;
    if (i < samples - 1) {
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  }

  video.srcObject = null;
  return Math.round(total / samples);
}

async function requestCameraStream(facingMode, withAudio = true) {
  const constraints = {
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 640 },
      height: { ideal: 480 }
    },
    audio: withAudio
      ? {
          echoCancellation: true,
          noiseSuppression: true
        }
      : false
  };
  return navigator.mediaDevices.getUserMedia(constraints);
}

function createSimulatedStream(locationText = 'GPS: Pending...') {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  let frame = 0;
  let running = true;

  const draw = () => {
    if (!running || !ctx) return;
    frame += 1;

    // Dark animated radar background
    const grad = ctx.createLinearGradient(0, 0, 640, 360);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 360);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 640; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 360);
      ctx.stroke();
    }
    for (let y = 0; y < 360; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(640, y);
      ctx.stroke();
    }

    // Pulsing recording ring
    const pulse = 36 + Math.sin(frame / 7) * 10;
    ctx.beginPath();
    ctx.arc(320, 152, pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(320, 152, 14, 0, Math.PI * 2);
    ctx.fillStyle = frame % 30 < 18 ? '#ef4444' : '#7f1d1d';
    ctx.fill();

    // Header badge
    ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
    ctx.fillRect(20, 20, 240, 32);
    ctx.fillStyle = '#fecaca';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('● SIMULATED PROTOTYPE FEED', 32, 41);

    // Center info
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Hardware Camera / Mic Not Granted', 320, 224);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 14px system-ui, sans-serif';
    ctx.fillText('Recording simulated video + timestamped SOS evidence', 320, 252);
    ctx.fillText(locationText, 320, 282);

    // Timecode footer
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 13px monospace';
    ctx.fillText(new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC', 20, 336);

    // Simulated waveform bars
    const barCount = 24;
    for (let i = 0; i < barCount; i += 1) {
      const h = 8 + Math.abs(Math.sin(frame / 5 + i * 0.7)) * 24;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.fillRect(420 + i * 8, 340 - h, 5, h);
    }

    requestAnimationFrame(draw);
  };

  requestAnimationFrame(draw);

  const canvasStream = canvas.captureStream ? canvas.captureStream(15) : null;
  let audioCtx = null;

  // Add a subtle silent audio track so MediaRecorder behaves like video+audio
  if (canvasStream && (window.AudioContext || window.webkitAudioContext)) {
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextCtor();
      const dest = audioCtx.createMediaStreamDestination();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      gain.gain.value = 0.0001; // near-silent
      osc.connect(gain);
      gain.connect(dest);
      osc.start();
      const track = dest.stream.getAudioTracks()[0];
      if (track) canvasStream.addTrack(track);
    } catch {
      // AudioContext optional
    }
  }

  return {
    stream: canvasStream,
    cleanup() {
      running = false;
      stopStreamTracks(canvasStream);
      if (audioCtx) {
        audioCtx.close().catch(() => undefined);
      }
    }
  };
}

/**
 * Opens rear camera first, inspects average frame luminance, and if the rear view
 * is completely black/dark, automatically switches to the front/selfie camera and
 * picks whichever camera has better visual clarity.
 */
export async function acquireBestCameraStream({ onStatus, locationText } = {}) {
  const report = (text) => {
    if (typeof onStatus === 'function') onStatus(text);
  };

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    report('Camera API unavailable — switching to simulated prototype recorder.');
    const sim = createSimulatedStream(locationText);
    return {
      stream: sim.stream,
      selectedCamera: 'Simulated Feed',
      luminance: null,
      switchReason: 'Camera API unsupported in this browser environment.',
      isSimulated: true,
      hasAudio: false,
      cleanup: sim.cleanup
    };
  }

  let rearStream = null;
  let frontStream = null;

  try {
    report('Checking rear camera brightness...');
    rearStream = await requestCameraStream('environment', true);
    const rearTrack = rearStream.getVideoTracks()[0];
    const rearDeviceId = rearTrack?.getSettings?.().deviceId;
    const rearLum = await measureStreamLuminance(rearStream);

    if (rearLum >= DARK_LUMINANCE_THRESHOLD) {
      report(`Rear camera clear (brightness ${rearLum}/255). Recording active.`);
      return {
        stream: rearStream,
        selectedCamera: 'Rear Camera',
        luminance: rearLum,
        switchReason: `Rear camera passed brightness check (${rearLum}/255).`,
        isSimulated: false,
        hasAudio: rearStream.getAudioTracks().length > 0,
        cleanup: () => stopStreamTracks(rearStream)
      };
    }

    report(`Rear camera is dark (${rearLum}/255). Checking selfie camera...`);
    try {
      frontStream = await requestCameraStream('user', true);
      const frontTrack = frontStream.getVideoTracks()[0];
      const frontDeviceId = frontTrack?.getSettings?.().deviceId;

      if (frontDeviceId && rearDeviceId && frontDeviceId === rearDeviceId) {
        // Single-camera device (e.g., laptop webcam)
        stopStreamTracks(frontStream);
        report(`Single camera detected (brightness ${rearLum}/255). Recording with available camera.`);
        return {
          stream: rearStream,
          selectedCamera: 'Device Camera',
          luminance: rearLum,
          switchReason: `Rear view was dark (${rearLum}/255), only 1 camera exists on this device.`,
          isSimulated: false,
          hasAudio: rearStream.getAudioTracks().length > 0,
          cleanup: () => stopStreamTracks(rearStream)
        };
      }

      const frontLum = await measureStreamLuminance(frontStream);
      if (frontLum >= rearLum) {
        stopStreamTracks(rearStream);
        report(`Switched to Selfie Camera (front ${frontLum}/255 vs rear ${rearLum}/255).`);
        return {
          stream: frontStream,
          selectedCamera: 'Selfie Camera',
          luminance: frontLum,
          switchReason: `Rear camera was too dark (${rearLum}/255). Auto-switched to Selfie camera (${frontLum}/255).`,
          isSimulated: false,
          hasAudio: frontStream.getAudioTracks().length > 0,
          cleanup: () => stopStreamTracks(frontStream)
        };
      }

      stopStreamTracks(frontStream);
      report(`Using Rear Camera (rear ${rearLum}/255 vs front ${frontLum}/255).`);
      return {
        stream: rearStream,
        selectedCamera: 'Rear Camera',
        luminance: rearLum,
        switchReason: `Both cameras low light; kept Rear camera (${rearLum}/255 vs front ${frontLum}/255).`,
        isSimulated: false,
        hasAudio: rearStream.getAudioTracks().length > 0,
        cleanup: () => stopStreamTracks(rearStream)
      };
    } catch {
      report(`Selfie camera unavailable. Continuing with Rear Camera (${rearLum}/255).`);
      return {
        stream: rearStream,
        selectedCamera: 'Rear Camera',
        luminance: rearLum,
        switchReason: `Rear camera was dark (${rearLum}/255); front camera unavailable.`,
        isSimulated: false,
        hasAudio: rearStream.getAudioTracks().length > 0,
        cleanup: () => stopStreamTracks(rearStream)
      };
    }
  } catch (err) {
    stopStreamTracks(rearStream);
    stopStreamTracks(frontStream);
    report('Camera/mic permission blocked or missing — running simulated prototype recording.');
    const sim = createSimulatedStream(locationText);
    return {
      stream: sim.stream,
      selectedCamera: 'Simulated Feed',
      luminance: null,
      switchReason: `Hardware camera unavailable (${err?.name || 'PermissionDenied'}). Using simulated feed.`,
      isSimulated: true,
      hasAudio: false,
      cleanup: sim.cleanup
    };
  }
}

export function createAudioLevelMonitor(stream, onLevel, isSimulated = false) {
  let rafId = null;
  let audioCtx = null;
  let active = true;

  if (isSimulated || !stream || stream.getAudioTracks().length === 0) {
    let t = 0;
    const tick = () => {
      if (!active) return;
      t += 0.14;
      const simulatedLevel = Math.min(1, 0.18 + Math.abs(Math.sin(t)) * 0.45 + Math.random() * 0.15);
      onLevel(simulatedLevel);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }

  try {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextCtor();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!active) return;
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) sum += data[i];
      const avg = sum / data.length / 255;
      onLevel(Math.min(1, avg * 2.2));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  } catch {
    onLevel(0.25);
  }

  return () => {
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    if (audioCtx) audioCtx.close().catch(() => undefined);
  };
}

export function startMediaRecording({ stream, durationSec = 60, onTick, onComplete, onError }) {
  const mimeType = pickSupportedMimeType();
  const chunks = [];
  let elapsed = 0;
  let stopped = false;

  let recorder = null;
  let intervalId = null;

  const finishEarly = () => {
    if (stopped) return;
    stopped = true;
    if (intervalId) clearInterval(intervalId);
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors
      }
    } else if (typeof onComplete === 'function') {
      onComplete({ blob: null, url: null, mimeType: mimeType || 'video/webm', elapsedSec: elapsed });
    }
  };

  if (!stream || typeof MediaRecorder === 'undefined') {
    intervalId = setInterval(() => {
      elapsed += 1;
      if (typeof onTick === 'function') onTick(elapsed, durationSec);
      if (elapsed >= durationSec) finishEarly();
    }, 1000);
    return { stop: finishEarly };
  }

  try {
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch (err) {
    if (typeof onError === 'function') onError(err);
    finishEarly();
    return { stop: finishEarly };
  }

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  recorder.onstop = () => {
    if (intervalId) clearInterval(intervalId);
    const finalMime = recorder.mimeType || mimeType || 'video/webm';
    const blob = chunks.length > 0 ? new Blob(chunks, { type: finalMime }) : null;
    const url = blob ? URL.createObjectURL(blob) : null;
    if (typeof onComplete === 'function') {
      onComplete({ blob, url, mimeType: finalMime, elapsedSec: Math.max(1, elapsed) });
    }
  };

  recorder.onerror = (event) => {
    if (typeof onError === 'function') onError(event.error || new Error('MediaRecorder error'));
  };

  recorder.start(1000);

  intervalId = setInterval(() => {
    elapsed += 1;
    if (typeof onTick === 'function') onTick(elapsed, durationSec);
    if (elapsed >= durationSec) {
      finishEarly();
    }
  }, 1000);

  return { stop: finishEarly };
}
