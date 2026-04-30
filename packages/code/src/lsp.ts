export interface LspPosition {
  line: number;
  character: number;
}

export interface LspRange {
  start: LspPosition;
  end: LspPosition;
}

export interface LspDiagnostic {
  range: LspRange;
  severity?: number;
  message: string;
  source?: string;
}

export interface LspConnectionOptions {
  endpoint: string;
  languageId: string;
  documentUri: string;
  workspaceUri?: string;
  onDiagnostics?: (diagnostics: LspDiagnostic[]) => void;
}

interface LspRequest {
  jsonrpc: '2.0';
  id?: number;
  method: string;
  params?: unknown;
}

// Maintains a small JSON-RPC client over WebSocket for language-server features
// without introducing heavyweight transport dependencies.
export class LspClient {
  private socket: WebSocket | undefined;
  private nextId = 1;

  constructor(private readonly options: LspConnectionOptions) {}

  connect(initialText: string): void {
    if (this.socket != null) return;
    this.socket = new WebSocket(this.options.endpoint);

    this.socket.addEventListener('open', () => {
      this.send({
        jsonrpc: '2.0',
        id: this.nextId++,
        method: 'initialize',
        params: {
          processId: null,
          rootUri: this.options.workspaceUri ?? null,
          capabilities: {},
          workspaceFolders: null,
          clientInfo: { name: '@pierre/code', version: '0.1.0' },
        },
      });

      this.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
      this.send({
        jsonrpc: '2.0',
        method: 'textDocument/didOpen',
        params: {
          textDocument: {
            uri: this.options.documentUri,
            languageId: this.options.languageId,
            version: 1,
            text: initialText,
          },
        },
      });
    });

    this.socket.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      const payload = JSON.parse(event.data) as {
        method?: string;
        params?: { diagnostics?: LspDiagnostic[] };
      };
      if (payload.method === 'textDocument/publishDiagnostics') {
        this.options.onDiagnostics?.(payload.params?.diagnostics ?? []);
      }
    });
  }

  publishChange(text: string, version: number): void {
    this.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: this.options.documentUri, version },
        contentChanges: [{ text }],
      },
    });
  }

  disconnect(): void {
    this.send({
      jsonrpc: '2.0',
      method: 'textDocument/didClose',
      params: { textDocument: { uri: this.options.documentUri } },
    });
    this.socket?.close();
    this.socket = undefined;
  }

  private send(request: LspRequest): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send(JSON.stringify(request));
  }
}
