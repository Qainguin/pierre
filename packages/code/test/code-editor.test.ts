import { describe, expect, test } from 'bun:test';
import { JSDOM } from 'jsdom';

import { CodeEditor } from '../src/CodeEditor';
import { countLines } from '../src/textMetrics';

describe('CodeEditor', () => {
  test('tracks value updates', () => {
    const dom = new JSDOM('<!doctype html><div id="host"></div>');
    const host = dom.window.document.getElementById(
      'host'
    ) as unknown as HTMLElement;
    const editor = new CodeEditor(host, { value: 'a\nb' });
    expect(editor.getValue()).toBe('a\nb');
    editor.setValue('x');
    expect(editor.getValue()).toBe('x');
  });

  test('inserts spaces on tab keypress', () => {
    const dom = new JSDOM('<!doctype html><div id="host"></div>');
    const host = dom.window.document.getElementById(
      'host'
    ) as unknown as HTMLElement;
    const editor = new CodeEditor(host, { value: 'abc' });
    editor.textarea.setSelectionRange(1, 1);
    editor.textarea.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true })
    );
    expect(editor.getValue()).toBe('a  bc');
  });
});

describe('countLines', () => {
  test('counts lines without split allocations', () => {
    expect(countLines('')).toBe(1);
    expect(countLines('a')).toBe(1);
    expect(countLines('a\nb\n')).toBe(3);
  });
});
