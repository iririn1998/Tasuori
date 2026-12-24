import { Collaboration } from "@tiptap/extension-collaboration";
import { EditorContent, useEditor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import type { XmlFragment } from "yjs";
import { isComposing } from "@/utils/isComposing.ts";
import { JapaneseInputRules } from "./JapaneseInputRules.ts";
import styles from "./index.module.css";

type RichTextEditorProps = {
  "aria-label": string;
  fragment: XmlFragment;
};

export const RichTextEditor = ({ "aria-label": ariaLabel, fragment }: RichTextEditorProps) => {
  const editor = useEditor(
    {
      extensions: [
        // 取り消しとやり直しは、他の人の編集を巻き込まない Collaboration のものを使う
        StarterKit.configure({ undoRedo: false }),
        JapaneseInputRules,
        Collaboration.configure({ fragment }),
      ],
      editorProps: {
        attributes: { role: "textbox", "aria-multiline": "true", "aria-label": ariaLabel },
        handleKeyDown: (view, event) => {
          if (event.key !== "Escape" || isComposing(event)) {
            return false;
          }
          view.dom.blur();
          return true;
        },
      },
    },
    [fragment],
  );

  return <EditorContent editor={editor} className={styles["rich-text-editor"]} />;
};
