// 本家 server/src/actions.ts（コピー: src-original/）を、@hatch依存だけ
// シムに差し替えて Node 用の単一バンドルへビルドする。
// 実行: bun run build.mjs   （Bun はビルド時のみ使用。実行は Node）
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));

const shimPlugin = {
  name: "oogiri-shims",
  setup(build) {
    build.onResolve({ filter: /^@hatch\/space-sdk$/ }, () => ({
      path: join(root, "shims", "space-sdk.mjs"),
    }));
    build.onResolve({ filter: /^@space\/privileged$/ }, () => ({
      path: join(root, "shims", "space-privileged.mjs"),
    }));
  },
};

const result = await Bun.build({
  entrypoints: [join(root, "src-original", "actions.ts")],
  outdir: join(root, "server-bundle"),
  naming: "actions.js",
  target: "node",
  format: "esm",
  plugins: [shimPlugin],
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
console.log("built server-bundle/actions.js");
