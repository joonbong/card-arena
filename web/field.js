import { power } from './power.js';
// 듀얼 필드: 게임 화면과 똑같은 원근 카메라로 찍은 입체 무대. 판의 칸과 정확히 겹침
export const tall = matchMedia('(max-width:800px) and (orientation:portrait)');   // 세로로 든 휴대폰은 세로 그림을 씀
export const FIELDS = { stars: '별바다 천문대', crypt: '자정의 수정 동굴', garden: '달빛 온실', tide: '산호 수문', forge: '잿불 대장간', sky: '구름 나루' };
// 상점에서 사는 필드
export const EXTRA = { frost: '서리 왕좌', dunes: '태양의 유적', blossom: '벚꽃 물가', neon: '한밤의 회로' };
export const AMBIENT = { frost: 'sky', dunes: 'sky', blossom: 'garden', neon: 'crypt' };
// 덱의 주 속성에 어울리는 필드
export const BY_ATTR = { 1: 'garden', 2: 'tide', 4: 'forge', 8: 'sky', 16: 'stars', 32: 'crypt', 64: 'stars' };
export const fieldImage = (name, small = false) => `url("/card-arena/web/fields/${name}${small ? '-s' : tall.matches ? '-p' : ''}.webp")`;
