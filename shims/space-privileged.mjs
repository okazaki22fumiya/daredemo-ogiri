// @space/privileged の最小シム（v3移植用）
// 本家 actions.ts は privilegedContracts.transcribeAudio / synthesizeSpeech を
// ctx.executePrivileged(contract, args) の識別子として渡すだけなので、
// 名前トークンに置き換える。実処理は lib/audio.mjs が担う。
export const privilegedContracts = {
  transcribeAudio: { __privilegedName: "transcribeAudio" },
  synthesizeSpeech: { __privilegedName: "synthesizeSpeech" },
};
