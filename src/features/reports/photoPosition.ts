export type PhotoCoordinates = { latitude: number; longitude: number }

export function validPosition(latitude?: number, longitude?: number): PhotoCoordinates | null {
  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  ) {
    return null
  }
  return { latitude, longitude }
}

const shutterWindowMs = 10_000

// Permission prompts can outlast the browser's position timeout.
export function positionAtShutter(
  shutterTime: number,
  signal: AbortSignal,
): Promise<PhotoCoordinates | null> {
  if (!navigator.geolocation || signal.aborted) return Promise.resolve(null)
  return new Promise((resolve) => {
    let watch: number | undefined
    function finish(position: PhotoCoordinates | null) {
      if (watch !== undefined) navigator.geolocation.clearWatch(watch)
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      resolve(position)
    }
    const cancel = () => finish(null)
    const timer = window.setTimeout(cancel, shutterWindowMs)
    signal.addEventListener('abort', cancel, { once: true })
    try {
      watch = navigator.geolocation.watchPosition(
        ({ coords, timestamp }) => {
          if (
            Math.abs(timestamp - shutterTime) <= shutterWindowMs &&
            coords.accuracy >= 0 &&
            coords.accuracy <= 150
          ) {
            const position = validPosition(coords.latitude, coords.longitude)
            if (position) finish(position)
          }
        },
        cancel,
        { enableHighAccuracy: true, maximumAge: 0, timeout: shutterWindowMs },
      )
    } catch {
      cancel()
    }
  })
}
