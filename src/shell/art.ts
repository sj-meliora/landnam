// 구운 그림과 그 자리 정보를 불러온다 (DP-1). 그림은 tools/bake의 스크립트로 만든다.

export type Place = 'house' | 'field' | 'rack' | 'pigsty' | 'yard';
export type SceneSeason = 'autumn' | 'winter' | 'spring';
export type Point = readonly [number, number];

export interface SpriteRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface ActorFrame {
  readonly w: number;
  readonly h: number;
  /** 발을 디딘 자리. 그림의 왼쪽 위에서 잰다. */
  readonly ax: number;
  readonly ay: number;
}

export interface PlaceInfo {
  readonly poly: readonly Point[];
  readonly label: Point;
  /** 그 일을 할 때 사람이 서는 자리. */
  readonly stand: Point;
}

export interface Manifest {
  readonly w: number;
  readonly h: number;
  /** 땅 위의 1 거리 단위가 장면의 몇 픽셀인지. */
  readonly k: number;
  readonly sprites: Record<string, SpriteRect>;
  readonly actors: Record<string, ActorFrame>;
  readonly places: Record<Place, PlaceInfo>;
  readonly points: {
    readonly pen: readonly Point[];
    readonly smoke: readonly Point[];
    readonly fire: Point;
    readonly boat: Point;
    readonly shore: readonly Point[];
    readonly door: Point;
    readonly home: Point;
    /** 닭이 돌아다니는 터의 네 귀퉁이. */
    readonly coop?: readonly Point[];
    /** 식구가 집안일을 하며 도는 길. */
    readonly rounds?: readonly Point[];
  };
}

export interface Art {
  readonly manifest: Manifest;
  /**
   * 지금 쓰는 계절의 배경만 들고 있는다. 배경 한 장이 풀리면 메모리를 40 MB 가까이 쓰므로,
   * 세 장을 다 들고 있으면 메모리가 적은 폰에서 앱이 죽을 수 있다.
   */
  readonly backgrounds: Partial<Record<SceneSeason, HTMLImageElement>>;
  readonly images: ReadonlyMap<string, HTMLImageElement>;
}

function artBase(): URL {
  return new URL('art/', document.baseURI);
}

/** 한 계절의 배경을 불러온다. */
export function loadBackground(season: SceneSeason): Promise<HTMLImageElement> {
  return loadImage(new URL(`bg_${season}.webp`, artBase()).href);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`그림을 불러오지 못했습니다: ${url}`));
    image.src = url;
  });
}

/** 조각 그림 전부와 지금 계절의 배경을 불러온다. 하나를 불러올 때마다 진행 정도(0~1)를 알려 준다. */
export async function loadArt(season: SceneSeason, onProgress: (done: number) => void): Promise<Art> {
  const base = artBase();
  const response = await fetch(new URL('manifest.json', base));
  if (!response.ok) throw new Error('그림의 자리 정보를 불러오지 못했습니다.');
  const manifest = (await response.json()) as Manifest;

  const names = [...Object.keys(manifest.sprites), ...Object.keys(manifest.actors)];
  const total = names.length + 1;
  let done = 0;
  const track = async (url: URL): Promise<HTMLImageElement> => {
    const image = await loadImage(url.href);
    done += 1;
    onProgress(done / total);
    return image;
  };

  const [background, sprites] = await Promise.all([
    track(new URL(`bg_${season}.webp`, base)),
    Promise.all(names.map((name) => track(new URL(`${name}.webp`, base)))),
  ]);
  return {
    manifest,
    backgrounds: { [season]: background },
    images: new Map(names.map((name, index) => [name, sprites[index]!])),
  };
}
