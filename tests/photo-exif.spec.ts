import { expect, test } from '@playwright/test'
import sharp from 'sharp'
import { embeddedPosition } from '../src/features/reports/photoExif'

test('앨범 원본의 GPS만 읽고 위치가 없거나 한쪽 좌표가 없으면 비워 둔다', async () => {
  const image = sharp({ create: { width: 8, height: 8, channels: 3, background: 'blue' } })
  const coordinates = {
    GPSLatitudeRef: 'S', GPSLatitude: '12/1 30/1 0/1',
    GPSLongitudeRef: 'W', GPSLongitude: '80/1 15/1 0/1',
  }
  for (const format of ['jpeg', 'png', 'webp'] as const) {
    const bytes = await image.clone().withExif({ IFD3: coordinates }).toFormat(format).toBuffer()
    const position = await embeddedPosition(new Blob([new Uint8Array(bytes)]))
    expect(position).toEqual({ latitude: -12.5, longitude: -80.25 })
  }
  const partial = await image.clone().withExif({
    IFD3: { GPSLatitude: coordinates.GPSLatitude, GPSLatitudeRef: 'S' },
  }).jpeg().toBuffer()
  expect(await embeddedPosition(new Blob([new Uint8Array(partial)]))).toBeNull()
  const plain = await image.jpeg().toBuffer()
  expect(await embeddedPosition(new Blob([new Uint8Array(plain)]))).toBeNull()
  expect(await embeddedPosition(new Blob(['broken']))).toBeNull()
})
