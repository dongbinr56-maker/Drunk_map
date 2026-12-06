export interface DriverProvider {
  name: string
  region: string
  phone: string
  source: string
}

// The pilot lists dispatch numbers published by the operators themselves.
// See the linked operator pages when updating the Seoul directory.
export const providers: DriverProvider[] = [
  {
    name: '1577 대리운전',
    region: '서울',
    phone: '1577-1577',
    source: 'https://www.1577-1577.com/',
  },
  {
    name: '스마트 오대리',
    region: '서울',
    phone: '1668-4881',
    source: 'https://odaeri.kr/guide/index.html',
  },
]
