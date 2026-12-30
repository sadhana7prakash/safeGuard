export async function checkLocationPermission() {
  if (!('permissions' in navigator) || !navigator.permissions.query) {
    return 'unknown';
  }
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state; // 'granted' | 'prompt' | 'denied'
  } catch {
    return 'unknown';
  }
}

export function formatCoords(location) {
  if (!location || typeof location.lat !== 'number' || typeof location.lng !== 'number') {
    return 'Location unavailable';
  }
  return `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`;
}

export function buildMapLinks(location) {
  if (!location || typeof location.lat !== 'number' || typeof location.lng !== 'number') {
    return null;
  }
  const { lat, lng } = location;
  return {
    googleMaps: `https://maps.google.com/?q=${lat},${lng}`,
    openStreetMap: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`
  };
}

export function createDemoLocation(reason = 'GPS unavailable — using prototype demo coordinates') {
  return {
    lat: 12.971599,
    lng: 77.594566,
    accuracy: 25,
    timestamp: new Date().toISOString(),
    simulated: true,
    note: reason
  };
}

export function captureCurrentLocation({ timeout = 8000, allowFallback = true } = {}) {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      if (allowFallback) {
        resolve(createDemoLocation('Geolocation API not supported — demo coordinates used'));
      } else {
        reject(new Error('Geolocation is not supported by this browser.'));
      }
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy || 0),
          timestamp: new Date(position.timestamp || Date.now()).toISOString(),
          simulated: false,
          note: 'Live GPS location captured'
        });
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? 'Location permission denied by browser.'
            : error.code === error.POSITION_UNAVAILABLE
              ? 'GPS signal unavailable on this device.'
              : 'Location request timed out.';

        if (allowFallback) {
          resolve(createDemoLocation(`${message} Using demo coordinates for prototype.`));
        } else {
          reject(new Error(message));
        }
      },
      {
        enableHighAccuracy: true,
        timeout,
        maximumAge: 10000
      }
    );
  });
}
