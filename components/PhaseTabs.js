"use client";
import { useState, useEffect } from "react";

const PHASES = [
  { key: "tokens", label: "1. Lexical" },
  { key: "parse", label: "2. Syntax" },
  { key: "ast", label: "3. AST" },
  { key: "symbols", label: "4. Symbol Table" },
  { key: "semantic", label: "5. Semantic" },
  { key: "tac", label: "6. TAC" },
  { key: "assembly", label: "7. Assembly" },
];

// Find which phase reported an error
function findErrorPhase(data) {
  if (!data) return null;
  if (data.tokens?.includes("Lexical error")) return "tokens";
  if (data.parse?.includes("Syntax error")) return "parse";
  if (data.semantic?.includes("Semantic error")) return "semantic";
  return null;
}

export default function PhaseTabs({ data, busy = false }) {
  const [active, setActive] = useState("tokens");
  const errorPhase = findErrorPhase(data);

  // On a new result: open the error tab if there is one, otherwise the first tab
  useEffect(() => {
    if (!data) return;
    setActive(findErrorPhase(data) ?? "tokens");
  }, [data]);

  const content = data?.[active];
  const activeLabel = PHASES.find((p) => p.key === active)?.label ?? "";

  let statusText = "Ready";
  let statusClass = "phase-status";
  if (busy) {
    statusText = "Running...";
    statusClass += " is-run";
  } else if (errorPhase) {
    const errLabel = PHASES.find((p) => p.key === errorPhase)?.label;
    statusText = `Error in ${errLabel}`;
    statusClass += " is-error";
  } else if (data) {
    statusText = "No errors";
  }

  return (
    <section className="phase-card" aria-label="Compiler phases">
      <div className="phase-head">
        <h2>Compiler Phases</h2>
        <span className={statusClass} role="status">
          {statusText}
        </span>
      </div>

      <div className="phase-pills" role="tablist" aria-label="Compiler phases">
        {PHASES.map((p) => {
          const hasError = errorPhase === p.key;
          const isActive = active === p.key;
          return (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(p.key)}
              className={`phase-pill${isActive ? " active" : ""}${hasError ? " has-error" : ""}`}
            >
              {p.label}
              {hasError ? " ⚠" : ""}
            </button>
          );
        })}
      </div>

      <pre
        className={`phase-body${content ? "" : " phase-ready"}`}
        role="tabpanel"
        aria-label={activeLabel}
      >
        {content
          ? typeof content === "string"
            ? content
            : JSON.stringify(content, null, 2)
          : "No output yet. Click Run Code (Ctrl + Enter)."}
      </pre>
    </section>
  );
}
