import pilotProviders from '../../../shared/pilotProviders.json'

export interface DriverProvider {
  name: string
  region: string
  phone: string
  source: string
}

export const providers: DriverProvider[] = pilotProviders
