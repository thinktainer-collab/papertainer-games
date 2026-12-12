# Papertainer Games

A small game studio, currently in beta testing. Browser games you can play instantly at
[games.papertainer.com](https://games.papertainer.com).

## Games

- **좀비 미로 탈출 (Zombie Maze Escape)** — `zombie-maze/`
  모바일 중심의 3D 일인칭 게임. 쉬움·보통·어려움을 고르고 화를 순서대로 해금합니다.
  1화: 열쇠 네 개와 미로 탈출. 2화: 큰 미로 추격전과 좀비 떼.
  3화: 더 큰 메카와 두 단계의 엄청 빠른 좀비.
  4화: 총 쏘는 좀비, 선택형 메모리·숨은 그림 도전과 사이보그.
  5화: 아파트 12층 계단실, 67초 옥상 생존, 구조 헬기의 새드엔딩.
- **뿡뿡 랠리 (Ppung Ppung Rally)** — `ppung-rally/`
  2D off-road racing (canvas). Fart-boost overtakes, hills and jump ramps,
  three courses that rotate endlessly, garage upgrades. No ending yet.
  Source and later 3D work live in the papertainer repo under `ppung-rally/`.
- **왜?? (Wae, saju scene play)** — `wae-saju/`
  A two-person saju "scene play": pick a friend character and re-read what was said today.
  Runs fully in the browser; characters a player makes are saved in that browser only.

## Structure

Each game lives in its own folder and is plain static files (no build step).
`zombie-maze/game/three.module.min.js` is three.js (MIT, see `three.LICENSE`).
