// @hatch/space-sdk の最小シム（v3移植用）
// 本家 server/src/actions.ts が使うのは defineAction と z のみ。
// RPCハーネス（引数検証・ディスパッチ）は server.mjs 側で自前実装する。
import { z } from "zod";

export { z };

/**
 * defineAction は定義オブジェクトをそのまま返す。
 * server.mjs が { request, response, handler } を取り出して使う。
 */
export function defineAction(def) {
  if (!def || typeof def.handler !== "function") {
    throw new Error("defineAction: handler is required");
  }
  return { __oogiriAction: true, ...def };
}
