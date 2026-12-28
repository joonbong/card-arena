# 카드 아레나 (휴대폰판)

혼자 쓰려고 만든 비상업 듀얼 프로그램입니다. 코나미와 관계가 없고, 코나미가 보증하지 않습니다.

주소: https://joonbong.github.io/card-arena/

## 이 저장소에 있는 것과 없는 것

- 있는 것: 프로그램, 직접 만든 필드·슬리브·메이트·음악, 카드 번호와 수치로 된 짝짓기 표(`data/facts.json`), 기본 덱의 카드 번호 목록
- 없는 것: 카드 이름과 설명, 카드 그림, 카드 효과 파일. 처음 열 때 쓰는 사람의 기기가 아래 공개 자료에서 직접 받아 그 기기에만 저장합니다.
- 덱과 기록은 쓰는 사람의 기기에만 남고 이곳으로 보내지 않습니다.

## 실행 중에 받아 오는 자료

| 자료 | 어디서 | 이용 조건 |
|---|---|---|
| 한글 카드 정보 | mycard/ygopro-database, DawnbrandBots/yaml-yugi | 각 저장소 안내 |
| 카드 효과 파일 | ProjectIgnis/CardScripts | AGPL-3.0 |
| 금제표 | DawnbrandBots/yaml-yugi-limit-regulation | 저장소 안내 |
| 카드 그림 | YGOPRODeck | 한 번만 받아 기기에 저장 |

## 함께 쓰는 프로그램과 소리

- 듀얼 엔진: `ocgcore-wasm` 0.1.7 (`web/index.js`, `web/ocgcore*.js`, `web/chunk*.js`). 안내문은 [LICENSE-ocgcore-wasm.md](LICENSE-ocgcore-wasm.md), 소스는 https://www.npmjs.com/package/ocgcore-wasm. 엔진 본체는 https://github.com/edo9300/ygopro-core (AGPL-3.0)
- 소리의 출처: [web/sound/SOURCES.txt](web/sound/SOURCES.txt)
- 글꼴: Pretendard, Song Myung, Gowun Batang, Alegreya SC, Hahmlet (모두 SIL OFL 1.1)

Yu-Gi-Oh!와 카드의 권리는 권리자에게 있습니다.
