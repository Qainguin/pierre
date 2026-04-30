# @pierre/code

`@pierre/code` is a modern editor package for PierreJS with syntax highlighting,
LSP integration, and framework adapters.

## Features

- VS Code-like syntax highlighting powered by Shiki
- Optional remote LSP (Language Server Protocol) over WebSocket
- Diagnostic underlines from LSP `publishDiagnostics`
- Frame-scheduled highlighting + O(n) line counting for large-file typing
  performance
- Built-in Tab indentation behavior
- Vanilla JavaScript API (`CodeEditor` class)
- Web component registration (`<pierre-code-editor>`)
- React adapter (`@pierre/code/react`)

## Install

```bash
bun add @pierre/code
```

## Vanilla JavaScript

```ts
import { CodeEditor } from '@pierre/code';

const editor = new CodeEditor(document.querySelector('#editor')!, {
  language: 'typescript',
  highlightedTheme: 'github-dark',
  value: 'export const hello = "world";\n',
  onChange(next) {
    console.log(next);
  },
  lsp: {
    endpoint: 'ws://localhost:3001/lsp',
    languageId: 'typescript',
    documentUri: 'file:///workspace/demo.ts',
    onDiagnostics(diagnostics) {
      console.log('LSP diagnostics', diagnostics);
    },
  },
});
```

## Web Components

```ts
import '@pierre/code/web-components';
```

```html
<pierre-code-editor language="javascript"
  >console.log('hello');</pierre-code-editor
>
```

## React

```tsx
import { CodeEditor } from '@pierre/code/react';

export function Demo() {
  return (
    <CodeEditor
      language="tsx"
      highlightedTheme="github-dark"
      value={`export function App() {\n  return <main>Hello</main>;\n}`}
      lsp={{
        endpoint: 'ws://localhost:3001/lsp',
        languageId: 'typescriptreact',
        documentUri: 'file:///workspace/App.tsx',
      }}
    />
  );
}
```

## LSP Transport Contract

`@pierre/code` expects a WebSocket server that forwards JSON-RPC messages to a
language server and sends JSON-RPC responses/notifications back to the client.
The package sends `initialize`, `initialized`, `textDocument/didOpen`,
`textDocument/didChange`, and `textDocument/didClose`, and consumes
`textDocument/publishDiagnostics` notifications.
