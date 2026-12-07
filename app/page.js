"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import CodeEditor from "../components/CodeEditor";
import PhaseTabs from "../components/PhaseTabs";

const SAMPLES = {
  c: [
    {
      id: "hello",
      name: "Hello World",
      code: `#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}\n`,
    },
    {
      id: "loop",
      name: "Loop & Sum",
      code: `#include <stdio.h>\n\nint main() {\n    int sum = 0;\n    for (int i = 1; i <= 5; i++) {\n        sum = sum + i;\n    }\n    printf("Sum = %d\\n", sum);\n    return 0;\n}\n`,
    },
    {
      id: "func",
      name: "Condition & Logic",
      code: `#include <stdio.h>\n\nint main() {\n    int a = 15, b = 25;\n    if (a < b) {\n        printf("%d is smaller\\n", a);\n    } else {\n        printf("%d is smaller\\n", b);\n    }\n    return 0;\n}\n`,
    },
  ],
  cpp: [
    {
      id: "hello",
      name: "Hello World",
      code: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}\n`,
    },
    {
      id: "loop",
      name: "Loop & Arithmetic",
      code: `#include <iostream>\nusing namespace std;\n\nint main() {\n    int total = 0;\n    for (int i = 1; i <= 5; i++) {\n        total += i * 2;\n    }\n    cout << "Total: " << total << endl;\n    return 0;\n}\n`,
    },
  ],
  java: [
    {
      id: "hello",
      name: "Hello World",
      code: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n`,
    },
    {
      id: "loop",
      name: "Loop & Sum",
      code: `public class Main {\n    public static void main(String[] args) {\n        int sum = 0;\n        for (int i = 1; i <= 5; i++) {\n            sum += i;\n        }\n        System.out.println("Sum: " + sum);\n    }\n}\n`,
    },
  ],
};

const LANGUAGES = [
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "java", label: "Java" },
];

export default function Home() {
  const [language, setLanguage] = useState("c");
  const [sampleId, setSampleId] = useState("hello");
  const [code, setCode] = useState(SAMPLES.c[0].code);
  const [stdin, setStdin] = useState("");
  const [output, setOutput] = useState("");
  const [exitCode, setExitCode] = useState(null);
  const [phases, setPhases] = useState(null);
  const [loading, setLoading] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [elapsed, setElapsed] = useState(null);
  const [langOpen, setLangOpen] = useState(false);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const langRef = useRef(null);
  const sampleRef = useRef(null);
  const workspaceRef = useRef(null);
  const toastTimer = useRef(null);

  const [sideWidth, setSideWidth] = useState(null);
  const [dragging, setDragging] = useState(false);

  const MIN_SIDE = 320;
  const MIN_EDITOR = 320;

  const notify = useCallback((msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  function clampSide(w) {
    const total = workspaceRef.current?.getBoundingClientRect().width ?? 1200;
    const max = Math.max(MIN_SIDE, total - MIN_EDITOR - 12);
    return Math.min(Math.max(w, MIN_SIDE), max);
  }

  function onResizeStart(e) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  }

  function onResizeMove(e) {
    if (!dragging) return;
    const rect = workspaceRef.current.getBoundingClientRect();
    setSideWidth(clampSide(rect.right - e.clientX - 6));
  }

  function onResizeEnd(e) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  }

  function onResizeKey(e) {
    const current =
      sideWidth ?? e.currentTarget.parentElement.querySelector(".side-pane").getBoundingClientRect().width;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSideWidth(clampSide(current + 24));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSideWidth(clampSide(current - 24));
    }
  }

  function changeLanguage(lang) {
    setLanguage(lang);
    const first = SAMPLES[lang][0];
    setSampleId(first.id);
    setCode(first.code);
    setLangOpen(false);
    notify(`Switched to ${LANGUAGES.find((l) => l.id === lang)?.label}`);
  }

  function selectSample(sample) {
    setSampleId(sample.id);
    setCode(sample.code);
    setSampleOpen(false);
    notify(`Loaded "${sample.name}"`);
  }

  const runCode = useCallback(async () => {
    setLoading(true);
    setPanelOpen(true);
    setOutput("Running...");
    setExitCode(null);
    const started = performance.now();
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code, stdin }),
      });
      const data = await res.json();
      const out = data.output ?? "";
      setOutput(out);
      setPhases(data.phases ?? null);

      const hasErr =
        !res.ok ||
        data.error ||
        /error:/i.test(out) ||
        JSON.stringify(data.phases ?? {}).includes("error");
      setExitCode(hasErr ? 1 : 0);

      const sec = ((performance.now() - started) / 1000).toFixed(2);
      setElapsed(performance.now() - started);
      notify(hasErr ? "Compilation finished with errors" : `Compiled & ran in ${sec}s`);
    } catch (e) {
      setOutput("Error: " + e.message);
      setExitCode(1);
      setElapsed(performance.now() - started);
      notify("Execution failed");
    }
    setLoading(false);
  }, [language, code, stdin, notify]);

  useEffect(() => {
    function onKey(e) {
      // Ctrl + J 
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setPanelOpen((open) => !open);
        return;
      }

      // Ctrl + Enter 
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        if (loading) return;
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
      if (!sampleRef.current?.contains(e.target)) setSampleOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const langLabel = LANGUAGES.find((item) => item.id === language)?.label ?? "C";
  const currentSamples = SAMPLES[language] || [];
  const activeSampleName = currentSamples.find((s) => s.id === sampleId)?.name ?? "Templates";

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="lexora-logo" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M6.5 4.5V17.5H15.5"
                stroke="url(#lexora-grad)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M15.5 8L19.5 12L15.5 16"
                stroke="#38bdf8"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="11.5" cy="12" r="1.5" fill="#fde047" />
              <defs>
                <linearGradient id="lexora-grad" x1="6.5" y1="4.5" x2="15.5" y2="17.5" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#fef08a" />
                  <stop offset="0.5" stopColor="#facc15" />
                  <stop offset="1" stopColor="#d97706" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          <div className="brand-text-group">
            <div className="brand-title-row">
              <span className="lexora-wordmark">Lexora</span>
              
            </div>
            <span className="lexora-subtitle">COMPILER STUDIO</span>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            role="switch"
            aria-checked={panelOpen}
            aria-controls="side-panel"
            aria-label={panelOpen ? "Right panel on" : "Right panel off"}
            aria-keyshortcuts="Control+j"
            title="Toggle side panel (Ctrl + J)"
            className={`panel-switch ${panelOpen ? "is-on" : "is-off"}`}
            onClick={() => setPanelOpen((open) => !open)}
          >
            <span className="panel-switch-label">{panelOpen ? "On" : "Off"}</span>
            <span className="panel-switch-knob" aria-hidden="true" />
          </button>

          {/* <div className="lang-wrap" ref={sampleRef}>
            <button
              type="button"
              className="lang-btn"
              aria-haspopup="listbox"
              aria-expanded={sampleOpen}
              onClick={() => setSampleOpen((open) => !open)}
              title="Load code template"
            >
              <span className="sample-dot" />
              {activeSampleName}
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path
                  d="M2.5 4.5 6 8l3.5-3.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            {sampleOpen && (
              <div className="lang-menu" role="listbox" aria-label="Sample presets">
                {currentSamples.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="option"
                    aria-selected={sampleId === s.id}
                    aria-current={sampleId === s.id}
                    onClick={() => selectSample(s)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div> */}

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
                <path
                  d="M2.5 4.5 6 8l3.5-3.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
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

      <div
        ref={workspaceRef}
        className={`workspace ${panelOpen ? "panel-on" : "panel-off"} ${dragging ? "is-dragging" : ""}`}
        style={sideWidth != null ? { "--side-w": `${sideWidth}px` } : undefined}
      >
        <section className="editor-pane">
          <CodeEditor language={language} value={code} onChange={setCode} />
        </section>

        <div
          className="resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize editor and compiler panel"
          tabIndex={panelOpen ? 0 : -1}
          title="Drag to resize (double-click to reset)"
          onPointerDown={onResizeStart}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeEnd}
          onPointerCancel={onResizeEnd}
          onDoubleClick={() => setSideWidth(null)}
          onKeyDown={onResizeKey}
        >
          <span className="resizer-grip" aria-hidden="true" />
        </div>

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
                  <span className="io-title-wrap">
                    <span className="term-dot in" />
                    Input (stdin)
                  </span>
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
                  <span className="io-title-wrap">
                    <span className="term-dot out" />
                    Output (stdout)
                  </span>
                  <div className="io-badges">
                    {exitCode != null && !loading && (
                      <span className={`exit-badge ${exitCode === 0 ? "is-ok" : "is-err"}`}>
                        Exit {exitCode}
                      </span>
                    )}
                    {elapsed != null && !loading && (
                      <span className="time-badge">{(elapsed / 1000).toFixed(2)}s</span>
                    )}
                  </div>
                </div>
                <pre className={!output ? "is-empty" : undefined}>{output}</pre>
              </div>
            </div>

            <PhaseTabs data={phases} busy={loading} onNotify={notify} />
          </div>
        </aside>
      </div>

      {toast && (
        <div className="app-toast" role="status">
          <span className="toast-dot" />
          {toast}
        </div>
      )}
    </main>
  );
}