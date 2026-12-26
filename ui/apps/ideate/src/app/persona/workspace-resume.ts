export interface WorkspaceResume {
  objectId: string;
  messageId?: string | null;
}

export interface TalkMapCamera {
  x: number;
  y: number;
  scale: number;
}

export interface WorkspaceTalkResume {
  centerKinds: Array<'talk' | 'brief' | 'compare'>;
  activeCenter: 'chat' | 'graph' | 'talk' | 'brief' | 'compare' | 'settings';
  talkRootId: string | null;
  talkTipId: string | null;
  talkMapCamera: TalkMapCamera | null;
}

export function resumeStorageKey(workspaceId: string): string {
  return `ideate.resume.${workspaceId}`;
}

export function talkResumeStorageKey(workspaceId: string): string {
  return `ideate.talk-resume.${workspaceId}`;
}

export function readTalkResume(storage: Storage, workspaceId: string): WorkspaceTalkResume | null {
  try {
    const raw = storage.getItem(talkResumeStorageKey(workspaceId));
    if (!raw) {
      return null;
    }
    const v = JSON.parse(raw) as Partial<WorkspaceTalkResume>;
    const kinds = Array.isArray(v.centerKinds)
      ? v.centerKinds.filter((k): k is 'talk' | 'brief' | 'compare' => k === 'talk' || k === 'brief' || k === 'compare')
      : [];
    const active = v.activeCenter;
    const camera = v.talkMapCamera;
    return {
      centerKinds: kinds,
      activeCenter: active === 'chat' || active === 'graph' || active === 'talk' || active === 'brief' || active === 'compare' || active === 'settings' ? active : 'chat',
      talkRootId: typeof v.talkRootId === 'string' ? v.talkRootId : null,
      talkTipId: typeof v.talkTipId === 'string' ? v.talkTipId : null,
      talkMapCamera:
        camera && typeof camera.x === 'number' && typeof camera.y === 'number' && typeof camera.scale === 'number'
          ? { x: camera.x, y: camera.y, scale: camera.scale }
          : null,
    };
  } catch {
    return null;
  }
}

export function writeTalkResume(storage: Storage, workspaceId: string, resume: WorkspaceTalkResume): void {
  if (!workspaceId) {
    return;
  }
  try {
    storage.setItem(talkResumeStorageKey(workspaceId), JSON.stringify(resume));
  } catch {
    /* ignore quota */
  }
}

export function readResume(storage: Storage, workspaceId: string): WorkspaceResume | null {
  try {
    const raw = storage.getItem(resumeStorageKey(workspaceId));
    if (!raw) {
      return null;
    }
    const v = JSON.parse(raw) as WorkspaceResume;
    if (!v || typeof v.objectId !== 'string' || !v.objectId) {
      return null;
    }
    return {
      objectId: v.objectId,
      messageId: typeof v.messageId === 'string' ? v.messageId : null,
    };
  } catch {
    return null;
  }
}

export function writeResume(
  storage: Storage,
  workspaceId: string,
  objectId: string,
  messageId?: string | null,
): void {
  if (!workspaceId || !objectId) {
    return;
  }
  try {
    storage.setItem(resumeStorageKey(workspaceId), JSON.stringify({ objectId, messageId: messageId ?? null }));
  } catch {
    /* ignore quota */
  }
}
