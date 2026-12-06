import { createReader } from 'exifreader/core'
import { heic, jpeg, png, webp } from 'exifreader/formats'
import { gps } from 'exifreader/groups'
import { GPSLatitude, GPSLatitudeRef, GPSLongitude, GPSLongitudeRef } from 'exifreader/tags/exif'
import { validPosition } from './photoPosition'

const reader = createReader({
  formats: [jpeg, png, webp, heic],
  groups: [gps],
  tags: [GPSLatitudeRef, GPSLatitude, GPSLongitudeRef, GPSLongitude],
})

export async function embeddedPosition(file: Blob) {
  try {
    const tags = await reader.load(file)
    const northSouth = tags.exif?.GPSLatitudeRef?.value.join('')
    const eastWest = tags.exif?.GPSLongitudeRef?.value.join('')
    if ((northSouth !== 'N' && northSouth !== 'S') || (eastWest !== 'E' && eastWest !== 'W')) {
      return null
    }
    return validPosition(tags.gps?.Latitude, tags.gps?.Longitude)
  } catch {
    return null
  }
}
