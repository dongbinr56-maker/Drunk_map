const names: Record<string, string> = {
  서울: '서울특별시',
  부산: '부산광역시',
  인천: '인천광역시',
  대구: '대구광역시',
  대전: '대전광역시',
  광주: '광주광역시',
  울산: '울산광역시',
  세종: '세종특별자치시',
}
export const fullRegionName = (short: string) => names[short] || short
