// Safari は変換を確定する Enter を isComposing が false のまま送るため、keyCode でも判定する
export const isComposing = (event: KeyboardEvent) => event.isComposing || event.keyCode === 229;
