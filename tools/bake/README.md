# 그림 굽기

게임의 그림은 손으로 그린 것이 아니라, 3D 장면을 코드로 만들어서 미리 구운 것이다 (DP-1). 이 폴더의 스크립트가 [Blender](https://www.blender.org/)를 Python 모듈(`bpy`)로 불러서 장면을 만들고, 배경과 조각 그림을 뽑는다. 결과는 `public/art`에 들어 있으므로, 그림을 바꾸지 않는다면 이 스크립트를 돌릴 필요가 없다.

## 파일

- `kit.py`: 도형을 쌓아서 물체를 만드는 도구와 재질.
- `farm.py`: 바닷가 농장의 장면. 땅과 바다, 나무, 건물, 살림살이, 사람과 짐승을 만들고 굽는다.
- `pack.py`: 구운 PNG를 WebP로 바꿔서 `public/art`에 넣는다.

## 굽는 법

```bash
python3 -m venv .venv && .venv/bin/pip install bpy pillow
.venv/bin/python farm.py sprites autumn out 1   # 상태에 따라 바뀌는 조각 그림과 manifest.json
.venv/bin/python farm.py bg autumn out 1        # 계절별 배경: autumn, winter, spring
.venv/bin/python farm.py bg winter out 1
.venv/bin/python farm.py bg spring out 1
.venv/bin/python pack.py out ../../public/art
```

사람과 짐승만 고쳤을 때에는 `farm.py actors autumn out 1`로 그것만 다시 구워서 이미 있는 `manifest.json`에 더한다. 환경 변수 `BAKE_ONLY=dog`처럼 이름의 앞부분을 주면 그 이름으로 시작하는 그림만 굽는다.

마지막 숫자는 해상도의 배율이다. `farm.py preview autumn out 0.3`처럼 작게 구우면 30초쯤에 전체 모습을 미리 볼 수 있다. 본 해상도(4096 × 2304)의 배경 한 장은 CPU로 15분쯤 걸린다.

## 그림이 게임과 맞물리는 방식

- 카메라는 고정되어 있고(내려다보는 각도 30도, 원근 없음), 모든 그림을 같은 카메라와 같은 조명으로 굽는다. 그래서 조각 그림을 배경 위의 제자리에 그대로 겹치면 맞는다.
- 배경에는 바뀌지 않는 것만 들어간다. 밭의 이삭, 덕장의 생선, 곡식 자루, 훈제 고기, 수련장의 물건은 단계별로 따로 굽고, 게임이 살림에 맞는 단계를 골라서 겹친다.
- 사람과 돼지, 닭, 개는 여덟 방향과 걸음마다 따로 굽고, 게임이 움직이면서 골라 그린다.
- `manifest.json`에는 조각 그림의 자리, 누를 수 있는 곳의 범위, 연기가 나는 자리 같은 정보가 들어 있다.
