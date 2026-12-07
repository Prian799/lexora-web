"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import CodeEditor from "../components/CodeEditor";
import PhaseTabs from "../components/PhaseTabs";

const TEMPLATES = {
  c: `#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}\n`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n`,
};

const LANGUAGES = [
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "java", label: "Java" },
];

export default function Home() {
  const [language, setLanguage] = useState("c");
  const [code, setCode] = useState(TEMPLATES.c);
  const [stdin, setStdin] = useState("");
  const [output, setOutput] = useState("");
  const [phases, setPhases] = useState(null);
  const [loading, setLoading] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [elapsed, setElapsed] = useState(null);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef(null);

  function changeLanguage(lang) {
    setLanguage(lang);
    setCode(TEMPLATES[lang]);
    setLangOpen(false);
  }

  const runCode = useCallback(async () => {
    setLoading(true);
    setOutput("Running...");
    const started = performance.now();
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code, stdin }),
      });
      const data = await res.json();
      setOutput(data.output ?? "");
      setPhases(data.phases ?? null);
    } catch (e) {
      setOutput("Error: " + e.message);
    }
    setElapsed(performance.now() - started);
    setLoading(false);
  }, [language, code, stdin]);

  useEffect(() => {
    function onKey(e) {
      if (loading) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runCode();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loading, runCode]);

  useEffect(() => {
    function onDoc(e) {
      if (!langRef.current?.contains(e.target)) setLangOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const langLabel = LANGUAGES.find((item) => item.id === language)?.label ?? "C";

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M9 2.5 4.5 7 9 11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span>Mini Online Compiler</span>
          <span className="ver">v1.0</span>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            role="switch"
            aria-checked={panelOpen}
            aria-controls="side-panel"
            aria-label={panelOpen ? "Right panel on" : "Right panel off"}
            title="Input, output, and compiler phases"
            className={`panel-switch ${panelOpen ? "is-on" : "is-off"}`}
            onClick={() => setPanelOpen((open) => !open)}
          >
            <span className="panel-switch-label">{panelOpen ? "On" : "Off"}</span>
            <span className="panel-switch-knob" aria-hidden="true" />
          </button>

          <div className="lang-wrap" ref={langRef}>
            <button
              type="button"
              className="lang-btn"
              aria-haspopup="listbox"
              aria-expanded={langOpen}
              onClick={() => setLangOpen((open) => !open)}
            >
              {langLabel}
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {langOpen && (
              <div className="lang-menu" role="listbox" aria-label="Language">
                {LANGUAGES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={language === item.id}
                    aria-current={language === item.id}
                    onClick={() => changeLanguage(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="run-btn"
            onClick={runCode}
            disabled={loading}
            aria-keyshortcuts="Control+Enter"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
              <path d="M3 1.8v8.4c0 .6.7 1 1.2.6l6.2-4.2c.5-.3.5-.9 0-1.2L4.2 1.2C3.7.8 3 1.2 3 1.8Z" />
            </svg>
            {loading ? "Running" : "Run Code"}
            <kbd>Ctrl + Enter</kbd>
          </button>
        </div>
      </header>

      <div className={`workspace ${panelOpen ? "panel-on" : "panel-off"}`}>
        <section className="editor-pane">
          <CodeEditor language={language} value={code} onChange={setCode} />
        </section>

        <aside
          id="side-panel"
          className="side-pane"
          aria-hidden={!panelOpen}
          inert={!panelOpen ? true : undefined}
        >
          <div className="side-pane-inner">
            <div className="io-grid">
              <div className="io-card">
                <div className="io-head">
                  <span>Input (stdin)</span>
                  <button
                    type="button"
                    className="linkish"
                    onClick={() => setStdin("")}
                    disabled={!stdin}
                  >
                    Clear
                  </button>
                </div>
                <textarea
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="> Enter stdin values..."
                  spellCheck={false}
                  aria-label="Input (stdin)"
                />
              </div>
              <div className="io-card">
                <div className="io-head">
                  <span>Output (stdout)</span>
                  {elapsed != null && !loading && (
                    <span className="time-badge">{(elapsed / 1000).toFixed(2)}s</span>
                  )}
                </div>
                <pre className={!output ? "is-empty" : undefined}>{output}</pre>
              </div>
            </div>

            <PhaseTabs data={phases} busy={loading} />
          </div>
        </aside>
      </div>
    </main>
  );
}
