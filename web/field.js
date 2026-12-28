import { power } from './power.js';
// 듀얼 필드: 3D로 만들어 위에서 내려다본 그림. 한 칸 100, 간격 4의 판에 맞춤
const W = 724, H = 516, X0 = -900, Y0 = -430, VW = W + 1800, VH = H + 800;
export const FIELDS = { stars: '별바다 천문대', crypt: '자정의 수정 동굴', garden: '달빛 온실', tide: '산호 수문', forge: '잿불 대장간', sky: '구름 나루' };
// 상점에서 사는 필드
export const EXTRA = { frost: '서리 왕좌', dunes: '태양의 유적', blossom: '벚꽃 물가', neon: '한밤의 회로' };
export const AMBIENT = { frost: 'sky', dunes: 'sky', blossom: 'garden', neon: 'crypt' };
// 덱의 주 속성에 어울리는 필드
export const BY_ATTR = { 1: 'garden', 2: 'tide', 4: 'forge', 8: 'sky', 16: 'stars', 32: 'crypt', 64: 'stars' };
// 큰 화면에서만 큰 그림을 씀
export const fieldImage = (name, small = false) => `url("/card-arena/web/fields/${name}${small ? '-s' : power.level === 2 && innerHeight * (devicePixelRatio || 1) > 1150 ? '-l' : ''}.webp")`;
// 판의 크기에 대한 그림의 위치 (%)
export const PLACE = { left: X0 / W * 100 + '%', top: Y0 / H * 100 + '%', width: VW / W * 100 + '%', height: VH / H * 100 + '%' };
