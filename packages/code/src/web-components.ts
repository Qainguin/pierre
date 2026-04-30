import { CodeEditor } from './CodeEditor';
import { CODE_EDITOR_TAG_NAME } from './constants';

if (
  typeof HTMLElement !== 'undefined' &&
  customElements.get(CODE_EDITOR_TAG_NAME) == null
) {
  class PierreCodeEditorElement extends HTMLElement {
    editor: CodeEditor | undefined;

    connectedCallback() {
      this.editor = new CodeEditor(this, {
        language: this.getAttribute('language') ?? 'plaintext',
        value: this.textContent ?? '',
        readOnly: this.hasAttribute('readonly'),
      });
    }
  }

  customElements.define(CODE_EDITOR_TAG_NAME, PierreCodeEditorElement);
}

export const CodeEditorWebComponentsLoaded = true;
