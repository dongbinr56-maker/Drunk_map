// Pages can be shared before the private API has its own HTTPS endpoint.
const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '')
export const apiAvailable = Boolean(configuredBase) || !location.hostname.endsWith('.github.io')

export function apiUrl(endpoint: string) {
  return (configuredBase || '/api') + endpoint
}
