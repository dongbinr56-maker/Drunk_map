export interface DriverLocation {
  latitude: number
  longitude: number
}
export interface NearbyProvider {
  id: string
  name: string
  phone: string
  address: string
  source: string
  distanceMeters: number
}
export const radiusMeters: number
export function validPosition(position: unknown): position is DriverLocation
export function searchCatalog(position: DriverLocation): {
  source: 'catalog'
  radiusMeters: number
  providers: NearbyProvider[]
}
