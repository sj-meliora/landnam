import { describe, expect, it } from 'vitest';
import { advance } from './advance';
import { applyCommand } from './command';
import { SAVE_VERSION, deserialize, serialize } from './save';
import { createInitialState } from './state';

describe('save', () => {
  it('저장했다가 되돌리면 같은 상태가 나온다', () => {
    let state = applyCommand(createInitialState(), { type: 'setFocus', focus: 'pigs' });
    state = advance(applyCommand(state, { type: 'resume' }), 25);
    const restored = deserialize(serialize({ state, savedAt: 1234 }));
    expect(restored).toEqual({ state, savedAt: 1234 });
  });

  it('되돌린 상태로 이어서 진행할 수 있다', () => {
    let state = applyCommand(createInitialState(), { type: 'setFocus', focus: 'fishing' });
    state = advance(applyCommand(state, { type: 'resume' }), 10);
    const restored = deserialize(serialize({ state, savedAt: 0 }))!;
    expect(advance(restored.state, 5)).toEqual(advance(state, 5));
  });

  it('읽을 수 없는 글자열은 null을 돌려준다', () => {
    expect(deserialize('')).toBeNull();
    expect(deserialize('{')).toBeNull();
    expect(deserialize('null')).toBeNull();
    expect(deserialize('{"version":1}')).toBeNull();
  });

  it('버전이 다른 저장은 읽지 않는다', () => {
    const text = serialize({ state: createInitialState(), savedAt: 0 });
    const other = text.replace(`"version":${SAVE_VERSION}`, `"version":${SAVE_VERSION + 1}`);
    expect(deserialize(other)).toBeNull();
  });

  it('모양이 맞지 않는 상태는 읽지 않는다', () => {
    const broken = { ...createInitialState(), pigs: 'three' };
    const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 0, state: broken });
    expect(deserialize(text)).toBeNull();
  });
});
