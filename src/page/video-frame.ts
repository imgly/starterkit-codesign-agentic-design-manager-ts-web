// A video's thumbnail, made where the person's file is: the browser decodes it, and its frame is a PNG kept beside it.

/** A PNG of the frame half a second in (or the middle of a shorter clip), at most `max` pixels wide or high; `undefined` when this browser cannot decode the file. */
export async function videoFrame(
  file: Blob,
  { max = 480, timeoutMs = 10_000 } = {}
): Promise<Blob | undefined> {
  const video = document.createElement('video');
  // Only to decode the bytes the page holds: the URL is never kept or sent.
  const url = URL.createObjectURL(file);
  const event = (name: 'loadeddata' | 'seeked') =>
    new Promise<void>((resolve, reject) => {
      video.addEventListener(name, () => resolve(), { once: true });
      video.addEventListener('error', () => reject(new Error('undecodable')), {
        once: true
      });
    });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), timeoutMs);
  });
  try {
    return await Promise.race([
      (async () => {
        video.muted = true;
        video.preload = 'auto';
        video.src = url;
        await event('loadeddata');
        const seeked = event('seeked');
        video.currentTime = Math.min(0.5, (video.duration || 0) / 2);
        await seeked;
        const scale = Math.min(
          1,
          max / Math.max(video.videoWidth, video.videoHeight, 1)
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        canvas
          .getContext('2d')
          ?.drawImage(video, 0, 0, canvas.width, canvas.height);
        return await new Promise<Blob | undefined>((resolve) =>
          canvas.toBlob((png) => resolve(png ?? undefined), 'image/png')
        );
      })(),
      timeout
    ]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

interface FramingEngine {
  asset: {
    findAssets(
      sourceId: string,
      q: { page: number; perPage: number }
    ): Promise<{
      assets: Array<{ meta?: { uri?: string; thumbUri?: string } }>;
    }>;
    assetSourceContentsChanged(sourceId: string): void;
  };
  editor: { getAbsoluteURI(uri: string): Promise<string> };
}

/**
 * Gives each video `sourceId` lists without a thumbnail, such as one the agent generated, a frame the page decodes: it
 * fetches the clip where the editor would (the source's `resolve`) and `keep` stores the PNG beside it.
 */
export async function frameUnframedVideos(
  engine: FramingEngine,
  sourceId: string,
  keep: (uri: string, png: Blob) => Promise<void>,
  frame: (clip: Blob) => Promise<Blob | undefined> = videoFrame
): Promise<void> {
  const { assets } = await engine.asset.findAssets(sourceId, {
    page: 0,
    perPage: 50
  });
  let framed = false;
  for (const { meta } of assets) {
    if (meta?.uri === undefined || meta.thumbUri !== undefined) continue;
    try {
      const clip = await fetch(await engine.editor.getAbsoluteURI(meta.uri));
      const png = await frame(await clip.blob());
      if (png === undefined) continue;
      await keep(meta.uri, png);
      framed = true;
    } catch {
      // A clip that does not load stays without a thumbnail, as it was.
    }
  }
  if (framed) engine.asset.assetSourceContentsChanged(sourceId);
}
