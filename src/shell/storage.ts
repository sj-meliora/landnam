// 브라우저 저장소에 읽고 쓴다 (DP-6). 글자열로 바꾸는 일은 코어의 save.ts가 맡는다.

import { deserialize, serialize, type Save } from '../core/save';

const KEY = 'landnam.save';

/** 저장된 게임을 읽는다. 없거나 읽을 수 없으면 null을 돌려준다. */
export function loadSave(): Save | null {
  try {
    const text = localStorage.getItem(KEY);
    return text === null ? null : deserialize(text);
  } catch {
    // 저장소를 쓸 수 없는 환경(예: 사생활 보호 모드)에서는 저장 없이 진행한다.
    return null;
  }
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, serialize(save));
  } catch {
    // 저장에 실패해도 게임은 계속한다.
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 지울 수 없으면 그대로 둔다.
  }
}
