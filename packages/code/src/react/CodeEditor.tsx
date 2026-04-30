import { useEffect, useMemo, useRef } from 'react';

import { CodeEditor, type CodeEditorOptions } from '../CodeEditor';

export interface ReactCodeEditorProps extends CodeEditorOptions {
  className?: string;
}

export function ReactCodeEditor(props: ReactCodeEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<CodeEditor | null>(null);

  const options = useMemo<CodeEditorOptions>(
    () => ({
      language: props.language,
      readOnly: props.readOnly,
      onChange: props.onChange,
      value: props.value,
      highlightedTheme: props.highlightedTheme,
      lsp: props.lsp,
      onDiagnostics: props.onDiagnostics,
    }),
    [
      props.highlightedTheme,
      props.language,
      props.lsp,
      props.onChange,
      props.onDiagnostics,
      props.readOnly,
      props.value,
    ]
  );

  const initialOptions = useRef(options);

  useEffect(() => {
    const host = hostRef.current;
    if (host == null) return;
    editorRef.current = new CodeEditor(host, initialOptions.current);
    return () => {
      editorRef.current?.dispose();
      host.shadowRoot?.replaceChildren();
      editorRef.current = null;
    };
  }, []);

  useEffect(() => {
    editorRef.current?.setOptions(options);
  }, [options]);

  return <div className={props.className} ref={hostRef} />;
}
