import * as Y from "yjs";

// 保存確認の判定（仕様書 08 保存確認 / 10 保存に含まれた変更だけを確認済みにする）
//
// サーバーは DB への保存が確定した後に、保存した時点の文書のスナップショット（状態ベクトルと削除の集合）を送る。
// 状態ベクトルだけでは文字の削除を区別できない（削除しても状態ベクトルは変わらない）ため、削除の集合も含めて比べる。
// 端末は、自分の文書のスナップショットが保存済みのスナップショットに含まれていれば、すべての変更を保存済みとみなす。

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export const encodeBase64 = (bytes: Uint8Array): string => {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]!;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const n = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += BASE64_ALPHABET[(n >> 18) & 63]! + BASE64_ALPHABET[(n >> 12) & 63]!;
    out += b1 === undefined ? "=" : BASE64_ALPHABET[(n >> 6) & 63]!;
    out += b2 === undefined ? "=" : BASE64_ALPHABET[n & 63]!;
  }
  return out;
};

export const decodeBase64 = (text: string): Uint8Array => {
  const digits = text.replace(/=+$/, "");
  const bytes = new Uint8Array(Math.floor((digits.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (const char of digits) {
    const value = BASE64_ALPHABET.indexOf(char);
    if (value < 0) throw new Error("Invalid base64 string");
    buffer = ((buffer << 6) | value) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[index++] = (buffer >> bits) & 0xff;
    }
  }
  return bytes;
};

/** outer が inner の変更（追加した内容と削除）をすべて含むか */
export const snapshotContains = (outer: Y.Snapshot, inner: Y.Snapshot): boolean => {
  for (const [client, clock] of inner.sv) {
    if ((outer.sv.get(client) ?? 0) < clock) return false;
  }
  for (const [client, deletions] of inner.ds.clients) {
    const covering = [...(outer.ds.clients.get(client) ?? [])].sort((a, b) => a.clock - b.clock);
    for (const deletion of deletions) {
      // [from, end) が outer の削除範囲の和で覆われているか
      let from = deletion.clock;
      const end = deletion.clock + deletion.len;
      for (const range of covering) {
        if (from >= end || range.clock > from) break;
        from = Math.max(from, range.clock + range.len);
      }
      if (from < end) return false;
    }
  }
  return true;
};

/** 文書の現在の状態を、保存済みの範囲として送る形（saved の snapshot）にする */
export const encodeSavedSnapshot = (doc: Y.Doc): string =>
  encodeBase64(Y.encodeSnapshot(Y.snapshot(doc)));

/** 文書のすべての変更（削除を含む）が、保存済みの範囲（saved の snapshot）に含まれているか */
export const isDocumentSaved = (doc: Y.Doc, savedSnapshot: string): boolean =>
  snapshotContains(Y.decodeSnapshot(decodeBase64(savedSnapshot)), Y.snapshot(doc));
