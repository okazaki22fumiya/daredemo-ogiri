// blob層: 本家の ctx.blobs（音声ファイル置き場）の自前実装。
// put したファイルは data/blobs/<key> に保存し、getUrl は同一オリジンの
// /blobs/<key> を返す（server.mjs が配信する）。
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

export function createBlobs(blobRoot) {
  mkdirSync(blobRoot, { recursive: true });
  const rootResolved = resolve(blobRoot);

  function safePath(key) {
    if (typeof key !== "string" || key.length === 0) return null;
    const p = resolve(rootResolved, key);
    if (p !== rootResolved && !p.startsWith(rootResolved + sep)) return null;
    return p;
  }

  return {
    async put(key, bytes, _opts = {}) {
      const p = safePath(key);
      if (!p) throw new Error(`invalid blob key: ${key}`);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, bytes);
      return { key };
    },
    async getUrl(key) {
      if (!key) return null;
      return `/blobs/${key}`;
    },
    // server.mjs の配信で使う
    pathFor(key) {
      return safePath(key);
    },
  };
}
