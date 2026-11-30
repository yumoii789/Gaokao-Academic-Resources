export const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

export function pdfMirrorCandidates(repository: string, path: string): string[] {
  const encoded = encodePath(path);
  return [
    'https://cdn.jsdelivr.net/gh/' + repository + '@main/' + encoded,
    'https://fastly.jsdelivr.net/gh/' + repository + '@main/' + encoded,
    'https://raw.gitmirror.com/' + repository + '/main/' + encoded,
    'https://raw.githubusercontent.com/' + repository + '/main/' + encoded,
  ];
}

async function probeMirror(url: string, parentSignal?: AbortSignal): Promise<boolean> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (parentSignal?.aborted) controller.abort();
  parentSignal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 6000);
  try {
    const head = await fetch(url, { method: 'HEAD', signal: controller.signal });
    if (head.ok) return true;
    const ranged = await fetch(url, { headers: { Range: 'bytes=0-255' }, signal: controller.signal });
    return ranged.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', abort);
  }
}

export async function probeFirstMirror(candidates: string[], parentSignal?: AbortSignal): Promise<string | null> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (parentSignal?.aborted) controller.abort();
  parentSignal?.addEventListener('abort', abort, { once: true });
  try {
    const winner = await Promise.any(candidates.map(async (candidate) => {
      const ok = await probeMirror(candidate, controller.signal);
      if (!ok) throw new Error('mirror unavailable');
      return candidate;
    }));
    controller.abort();
    return winner;
  } catch {
    return null;
  } finally {
    parentSignal?.removeEventListener('abort', abort);
  }
}
