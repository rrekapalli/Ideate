import { readResume, readTalkResume, resumeStorageKey, talkResumeStorageKey, writeResume, writeTalkResume } from './workspace-resume';

describe('workspace-resume', () => {
  it('round-trips the last focused card and message', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    } as Storage;
    writeResume(storage, 'ws1', 'obj9', 'msg2');
    expect(store.get(resumeStorageKey('ws1'))).toContain('obj9');
    expect(readResume(storage, 'ws1')).toEqual({ objectId: 'obj9', messageId: 'msg2' });
    expect(readResume(storage, 'missing')).toBeNull();
  });

  it('round-trips talk tabs, tip, and map camera', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    } as Storage;
    writeTalkResume(storage, 'ws1', {
      centerKinds: ['talk', 'brief'],
      activeCenter: 'talk',
      talkRootId: 'root1',
      talkTipId: 'msg9',
      talkMapCamera: { x: 12, y: 8, scale: 0.9 },
    });
    expect(store.get(talkResumeStorageKey('ws1'))).toContain('root1');
    expect(readTalkResume(storage, 'ws1')).toEqual({
      centerKinds: ['talk', 'brief'],
      activeCenter: 'talk',
      talkRootId: 'root1',
      talkTipId: 'msg9',
      talkMapCamera: { x: 12, y: 8, scale: 0.9 },
    });
  });

  it('defaults a missing center tab to chat', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    } as Storage;
    store.set(talkResumeStorageKey('ws1'), JSON.stringify({ centerKinds: [], talkRootId: null, talkTipId: null }));
    expect(readTalkResume(storage, 'ws1')?.activeCenter).toBe('chat');
  });
});
