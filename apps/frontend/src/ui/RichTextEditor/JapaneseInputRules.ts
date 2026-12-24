import { Extension, markInputRule } from "@tiptap/core";

const rules = [
  { mark: "bold", find: /(?<![\w*])\*\*(?!\s)([^*]+)(?<!\s)\*\*$/ },
  { mark: "italic", find: /(?<![\w*])\*(?!\s)([^*]+)(?<!\s)\*$/ },
  { mark: "strike", find: /(?<![\w~])~~(?!\s)([^~]+)(?<!\s)~~$/ },
];

// 標準の記法は直前に空白を求めるため、空白で区切らない日本語の途中でも書式を付けられるようにする
export const JapaneseInputRules = Extension.create({
  name: "japaneseInputRules",
  addInputRules() {
    return rules.map(({ mark, find }) =>
      markInputRule({ find, type: this.editor.schema.marks[mark] }),
    );
  },
});
