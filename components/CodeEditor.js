"use client";
import { useState } from "react";
import Editor from "@monaco-editor/react";

const FILE_NAMES = { c: "main.c", cpp: "main.cpp", java: "Main.java" };

const OPTIONS = {
  fontSize: 14,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  lineHeight: 22,
  minimap: { enabled: false },
  tabSize: 4,
  insertSpaces: true,
  scrollBeyondLastLine: false,
  automaticLayout: true,
  padding: { top: 14, bottom: 14 },
  renderLineHighlight: "line",
  smoothScrolling: true,
  fixedOverflowWidgets: true,
  overviewRulerLanes: 0,
  hideCursorInOverviewRuler: true,
  scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
};

function defineTheme(monaco) {
  monaco.editor.defineTheme("lexora", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#121318",
      "editor.foreground": "#e6e4de",
      "editor.lineHighlightBackground": "#1c1d24",
      "editor.selectionBackground": "#3d4f6a88",
      "editorLineNumber.foreground": "#5a5c66",
      "editorLineNumber.activeForeground": "#d5d3cc",
      "editorCursor.foreground": "#f0d48a",
      "editorWidget.background": "#1c1d24",
      "editorWidget.border": "#2a2c34",
    },
  });
}

export default function CodeEditor({ language, value, onChange }) {
  const [pos, setPos] = useState({ line: 1, column: 1 });
  const [copied, setCopied] = useState(false);
  const monacoLang = { c: "c", cpp: "cpp", java: "java" }[language];

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(value ?? "");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="editor-card">
      <div className="editor-tabbar">
        <span className="file-chip">
          <span className="file-dot" aria-hidden="true" />
          {FILE_NAMES[language] ?? "main.c"}
        </span>
        <button type="button" className="icon-btn" onClick={copyCode} aria-label="Copy code" title={copied ? "Copied" : "Copy"}>
          {copied ? (
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
              <path d="M3 7.5 6.2 11 12 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
              <rect x="5" y="5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
              <path d="M10 5V3.5A1.5 1.5 0 0 0 8.5 2h-5A1.5 1.5 0 0 0 2 3.5v5A1.5 1.5 0 0 0 3.5 10H5" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          )}
        </button>
      </div>
      <div className="editor-body">
        <Editor
          height="100%"
          theme="lexora"
          language={monacoLang}
          value={value}
          onChange={(v) => onChange(v ?? "")}
          beforeMount={defineTheme}
          onMount={(editor) => {
            const p = editor.getPosition();
            if (p) setPos({ line: p.lineNumber, column: p.column });
            editor.onDidChangeCursorPosition((e) => {
              setPos({ line: e.position.lineNumber, column: e.position.column });
            });
          }}
          options={OPTIONS}
        />
      </div>
      <div className="editor-status">
        <span>
          Ln {pos.line}, Col {pos.column}
          <span style={{ marginLeft: 16 }}>Spaces: 4</span>
        </span>
        <span>UTF-8</span>
      </div>
    </div>
  );
}
