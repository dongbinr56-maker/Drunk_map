import { useLayoutEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import { getRegionalMap, type MapLabel } from './regions'
import './region-map.css'

type RegionMapProps = {
  region: string
  preview?: boolean
  focus?: { place: MapLabel } | null
  onRecenter?: () => void
}

function makeLabel([name, lat, lng, kind = 'place']: MapLabel) {
  const label = document.createElement('span')
  label.className = `regional-label regional-label--${kind}`
  label.textContent = name
  const icon = L.divIcon({ className: 'regional-label-anchor', html: label, iconSize: [0, 0] })
  return L.marker([lat, lng], { icon, interactive: false, keyboard: false })
}

const regionPin = L.divIcon({
  className: 'regional-focus',
  iconSize: [0, 0],
  iconAnchor: [0, 0],
  html: '<span class="regional-focus__halo"></span><span class="regional-focus__shadow"></span><span class="regional-focus__pin"><i></i></span>',
})

export default function RegionMap({ region, preview = false, focus, onRecenter }: RegionMapProps) {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const pinRef = useRef<L.Marker | null>(null)
  const homeZoom = useRef(12.75)
  const [limits, setLimits] = useState({ atMin: false, atMax: false })
  const area = getRegionalMap(region)

  useLayoutEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return

    const bounds = L.latLngBounds(area.bounds)
    const map = L.map(surface, {
      center: area.center,
      zoom: 12.75,
      minZoom: 12,
      maxZoom: 14.25,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      dragging: !preview,
      touchZoom: !preview,
      keyboard: !preview,
      boxZoom: false,
      doubleClickZoom: !preview,
      maxBounds: bounds,
      maxBoundsViscosity: 1,
    })
    mapRef.current = map
    L.imageOverlay(`${import.meta.env.BASE_URL}map/${area.image}.webp`, bounds, {
      interactive: false,
      alt: '',
    }).addTo(map)
    const pinMarker = L.marker(area.center, {
      icon: regionPin,
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000,
    }).addTo(map)

    pinRef.current = pinMarker
    const labels = area.labels.map(makeLabel)
    const labelGroup = L.layerGroup().addTo(map)
    // Prioritise administrative names and keep labels clear of the region pin.
    const arrangeLabels = () => {
      labelGroup.clearLayers()
      const pin = map.latLngToLayerPoint(pinMarker.getLatLng())
      const occupied = [L.bounds(pin.subtract([24, 38]), pin.add([24, 12]))]
      labels.forEach((marker, index) => {
        const name = area.labels[index][0]
        const isDistrict = area.labels[index][3] === 'district'
        const halfWidth = name.length * (isDistrict ? 7 : 5.8) + 7
        const p = map.latLngToLayerPoint(marker.getLatLng())
        const box = L.bounds(p.subtract([halfWidth, 12]), p.add([halfWidth, 12]))
        if (!occupied.some((other) => other.intersects(box))) {
          occupied.push(box)
          marker.addTo(labelGroup)
        }
      })
    }
    const update = () => {
      arrangeLabels()
      setLimits({
        atMin: map.getZoom() <= map.getMinZoom(),
        atMax: map.getZoom() >= map.getMaxZoom(),
      })
    }
    const resize = () => {
      if (!surface.clientWidth || !surface.clientHeight) return
      map.invalidateSize({ pan: false })
      const minimum = Math.min(map.getMaxZoom(), Math.max(12, map.getBoundsZoom(bounds, true)))
      map.setMinZoom(minimum)
      homeZoom.current = Math.max(12.75, minimum)
      map.panInsideBounds(bounds, { animate: false })
      update()
    }

    pinMarker.on('move', arrangeLabels)
    map.on('zoomend', update)
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(surface)
    return () => {
      observer.disconnect()
      pinMarker.off('move', arrangeLabels)
      pinRef.current = null
      map.off('zoomend', update)
      map.remove()
      mapRef.current = null
    }
  }, [area, preview])

  useLayoutEffect(() => {
    const map = mapRef.current
    const pin = pinRef.current
    if (!map || !pin || preview || !focus) return

    const [name, lat, lng] = focus.place
    const caption = document.createElement('span')
    caption.textContent = name
    pin.setLatLng([lat, lng])
    if (pin.getTooltip()) {
      pin.setTooltipContent(caption)
    } else {
      pin
        .bindTooltip(caption, {
          permanent: true,
          direction: 'bottom',
          offset: [0, 4],
          className: 'regional-place-tip',
        })
        .openTooltip()
    }
    map.setView([lat, lng], Math.max(homeZoom.current, 14), { animate: false })
  }, [area, focus, preview])

  const recenter = () => {
    pinRef.current?.unbindTooltip().setLatLng(area.center)
    mapRef.current?.setView(area.center, homeZoom.current, { animate: false })
    onRecenter?.()
  }

  return (
    <div className={`region-map${preview ? ' region-map--preview' : ''}`}>
      <div
        ref={surfaceRef}
        className="region-map__surface"
        role={preview ? 'img' : 'region'}
        aria-label={
          preview
            ? `${region} 지역 지도 미리보기`
            : `${region} 지역 지도. 방향키로 이동하고 확대하거나 축소할 수 있어요.`
        }
      />
      {!preview && (
        <div className="region-map__controls" role="group" aria-label="지도 조작">
          <div className="region-map__zoom">
            <button
              type="button"
              aria-label="지도 확대"
              title="지도 확대"
              disabled={limits.atMax}
              onClick={() => mapRef.current?.zoomIn()}
            >
              <Plus size={17} strokeWidth={2} />
            </button>
            <button
              type="button"
              aria-label="지도 축소"
              title="지도 축소"
              disabled={limits.atMin}
              onClick={() => mapRef.current?.zoomOut()}
            >
              <Minus size={17} strokeWidth={2} />
            </button>
          </div>
          <button
            type="button"
            className="region-map__center"
            aria-label="선택한 지역 중심으로"
            title="선택한 지역 중심으로"
            onClick={recenter}
          >
            <LocateFixed size={17} strokeWidth={2} />
          </button>
        </div>
      )}
      <div className="region-map__credit">
        <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
          © OpenMapTiles
        </a>
        <span aria-hidden="true"> · </span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap
        </a>
      </div>
    </div>
  )
}
