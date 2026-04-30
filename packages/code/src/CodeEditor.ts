import { transformerNotationDiff } from '@shikijs/transformers';
import { codeToHtml } from 'shiki';

import {
  LspClient,
  type LspConnectionOptions,
  type LspDiagnostic,
} from './lsp';
import rawStyles from './style.css';
import { countLines } from './textMetrics';

export interface CodeEditorOptions {
  language?: string;
  value?: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  highlightedTheme?: string;
  lsp?: LspConnectionOptions;
  onDiagnostics?: (diagnostics: LspDiagnostic[]) => void;
}

export class CodeEditor {
  readonly textarea: HTMLTextAreaElement;
  private readonly lineNumbers: HTMLPreElement;
  private readonly highlightLayer: HTMLDivElement;
  private readonly diagnosticsLayer: HTMLDivElement;
  private onChange: ((value: string) => void) | undefined;
  private onDiagnostics: ((diagnostics: LspDiagnostic[]) => void) | undefined;
  private language = 'plaintext';
  private theme = 'github-dark';
  private renderVersion = 0;
  private pendingFrame: number | null = null;
  private lastHighlightedValue = '';
  private documentVersion = 1;
  private lspClient: LspClient | undefined;

  constructor(host: HTMLElement, options: CodeEditorOptions = {}) {
    const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${rawStyles}</style><div class="wrapper"><pre class="lines"></pre><div class="editor-shell"><div class="highlight" aria-hidden="true"></div><div class="diagnostics" aria-hidden="true"></div><textarea class="editor" spellcheck="false"></textarea></div></div>`;

    this.lineNumbers = root.querySelector('.lines') as HTMLPreElement;
    this.highlightLayer = root.querySelector('.highlight') as HTMLDivElement;
    this.diagnosticsLayer = root.querySelector(
      '.diagnostics'
    ) as HTMLDivElement;
    this.textarea = root.querySelector('.editor') as HTMLTextAreaElement;

    this.textarea.addEventListener('input', () => {
      const value = this.textarea.value;
      this.renderLineNumbers(value);
      this.scheduleHighlighting(value);
      this.onChange?.(value);
      this.documentVersion += 1;
      this.lspClient?.publishChange(value, this.documentVersion);
    });

    this.textarea.addEventListener('scroll', () => {
      this.highlightLayer.scrollTop = this.textarea.scrollTop;
      this.highlightLayer.scrollLeft = this.textarea.scrollLeft;
      this.diagnosticsLayer.scrollTop = this.textarea.scrollTop;
    });

    this.textarea.addEventListener('keydown', (event) => {
      if (
        event.key !== 'Tab' ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }
      event.preventDefault();
      this.insertTextAtSelection('  ');
    });

    this.setOptions(options);
  }

  setOptions(options: CodeEditorOptions): void {
    if (options.readOnly != null) this.textarea.readOnly = options.readOnly;
    if (options.language != null) this.setLanguage(options.language);
    if (options.highlightedTheme != null)
      this.setTheme(options.highlightedTheme);
    if (options.onChange != null) this.onChange = options.onChange;
    if (options.onDiagnostics != null)
      this.onDiagnostics = options.onDiagnostics;

    if (options.lsp != null) this.connectLsp(options.lsp);

    if (options.value != null) this.setValue(options.value);
    else this.scheduleHighlighting(this.textarea.value);
  }

  setLanguage(language: string): void {
    this.language = language;
    this.scheduleHighlighting(this.textarea.value);
  }

  setTheme(theme: string): void {
    this.theme = theme;
    this.scheduleHighlighting(this.textarea.value);
  }

  connectLsp(options: LspConnectionOptions): void {
    this.disconnectLsp();
    this.lspClient = new LspClient({
      ...options,
      onDiagnostics: (diagnostics) => {
        this.renderDiagnostics(diagnostics);
        this.onDiagnostics?.(diagnostics);
        options.onDiagnostics?.(diagnostics);
      },
    });
    this.lspClient.connect(this.textarea.value);
  }

  disconnectLsp(): void {
    this.lspClient?.disconnect();
    this.lspClient = undefined;
    this.diagnosticsLayer.replaceChildren();
  }

  setValue(value: string): void {
    this.textarea.value = value;
    this.renderLineNumbers(value);
    this.scheduleHighlighting(value);
  }

  getValue(): string {
    return this.textarea.value;
  }

  dispose(): void {
    if (
      this.pendingFrame != null &&
      typeof cancelAnimationFrame === 'function'
    ) {
      cancelAnimationFrame(this.pendingFrame);
    }
    this.disconnectLsp();
  }

  private insertTextAtSelection(text: string): void {
    const start = this.textarea.selectionStart;
    const end = this.textarea.selectionEnd;
    const value = this.textarea.value;
    this.textarea.value = `${value.slice(0, start)}${text}${value.slice(end)}`;
    const nextCursor = start + text.length;
    this.textarea.setSelectionRange(nextCursor, nextCursor);
    const EventCtor =
      this.textarea.ownerDocument.defaultView?.Event ?? globalThis.Event;
    this.textarea.dispatchEvent(new EventCtor('input', { bubbles: true }));
  }

  private renderLineNumbers(value: string): void {
    const lineCount = countLines(value);
    const lines = new Array<string>(lineCount);
    for (let index = 0; index < lineCount; index += 1) {
      lines[index] = `${index + 1}`;
    }
    this.lineNumbers.textContent = lines.join('\n');
  }

  private renderDiagnostics(diagnostics: LspDiagnostic[]): void {
    const markers: HTMLDivElement[] = [];
    for (const diagnostic of diagnostics) {
      const marker = document.createElement('div');
      marker.className = 'diagnostic-marker';
      marker.style.top = `${diagnostic.range.start.line * 24 + 12}px`;
      marker.title = diagnostic.message;
      markers.push(marker);
    }
    this.diagnosticsLayer.replaceChildren(...markers);
  }

  // Schedules highlighting to animation frames so fast typing coalesces many
  // input events into fewer expensive syntax-highlighting operations.
  private scheduleHighlighting(value: string): void {
    if (value === this.lastHighlightedValue && this.pendingFrame == null)
      return;
    if (
      this.pendingFrame != null &&
      typeof cancelAnimationFrame === 'function'
    ) {
      cancelAnimationFrame(this.pendingFrame);
    }
    if (typeof requestAnimationFrame !== 'function') {
      void this.renderHighlighting(value);
      return;
    }

    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = null;
      void this.renderHighlighting(value);
    });
  }

  // Uses Shiki so highlighted output matches modern VS Code-like grammars.
  private async renderHighlighting(value: string): Promise<void> {
    const renderId = ++this.renderVersion;
    const html = await codeToHtml(value.length === 0 ? ' ' : value, {
      lang: this.language,
      theme: this.theme,
      transformers: [transformerNotationDiff()],
    });

    if (renderId !== this.renderVersion) return;
    this.lastHighlightedValue = value;
    this.highlightLayer.innerHTML = html;
    const codeEl = this.highlightLayer.querySelector('code');
    if (codeEl instanceof HTMLElement) {
      codeEl.style.minHeight = '100%';
      codeEl.style.whiteSpace = 'pre';
    }
  }
}
