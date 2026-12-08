"use client";
import { useState, useEffect } from "react";

const PHASES = [
  { key: "tokens", label: "1. Lexical" },
  { key: "parse", label: "2. Syntax" },
  { key: "ast", label: "3. AST" },
  { key: "symbols", label: "4. Symbol Table" },
  { key: "semantic", label: "5. Semantic" },
  { key: "tac", label: "6. TAC" },
  { key: "optimize", label: "7. Optimization" },
  { key: "assembly", label: "8. Assembly" },
];

function findErrorPhase(data) {
  if (!data) return null;
  if (typeof data.tokens === "string" && data.tokens.includes("Lexical error")) return "tokens";
  if (typeof data.parse === "string" && data.parse.includes("Syntax error")) return "parse";
  if (typeof data.semantic === "string" && data.semantic.includes("Semantic error")) return "semantic";
  return null;
}

function getPhaseState(key, data, errorPhase) {
  if (!data || !data[key]) return "idle";
  if (errorPhase === key) return "error";
  if (errorPhase) {
    const errIdx = PHASES.findIndex((p) => p.key === errorPhase);
    const curIdx = PHASES.findIndex((p) => p.key === key);
    if (curIdx > errIdx) return "skipped";
  }
  return "pass";
}

function getBadgeClass(type = "") {
  const t = String(type).toUpperCase();
  if (t.includes("KEYWORD")) return "badge-keyword";
  if (t.includes("IDENTIFIER")) return "badge-ident";
  if (t.includes("STRING") || t.includes("CHAR")) return "badge-string";
  if (t.includes("INT") || t.includes("FLOAT") || t.includes("NUM")) return "badge-num";
  if (t.includes("PREPROCESSOR")) return "badge-preproc";
  if (t.includes("OPERATOR")) return "badge-op";
  return "badge-default";
}

function LexicalView({ content }) {
  const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

  const rows = [];
  let totalText = "";
  let statusText = "";
  let hasError = false;

  lines.forEach((line) => {
    if (line.startsWith("LINE:COL")) return;
    if (line.toLowerCase().startsWith("total tokens")) {
      totalText = line.split(":")[1]?.trim() || "";
      return;
    }
    if (line.toLowerCase().includes("error")) {
      statusText = line;
      hasError = !line.toLowerCase().startsWith("no ");
      return;
    }
    const match = line.match(/^(\d+:\d+)\s+(\S+)\s+(.+)$/);
    if (match) {
      rows.push({ loc: match[1], type: match[2], lexeme: match[3] });
    }
  });

  if (rows.length === 0) {
    return <StructuredLinesView title="Lexical Output" badge="Tokens" content={text} />;
  }

  return (
    <div className="pv-stack">
      <div className="pv-table-box">
        <table className="pv-table">
          <thead>
            <tr>
              <th style={{ width: "84px" }}>LINE:COL</th>
              <th style={{ width: "136px" }}>TYPE</th>
              <th>LEXEME</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="pv-muted">{r.loc}</td>
                <td>
                  <span className={`pv-badge ${getBadgeClass(r.type)}`}>{r.type}</span>
                </td>
                <td className="pv-lexeme">{r.lexeme}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pv-summary-bar">
        <div className="pv-summary-left">
          <span>Total tokens:</span>
          <span className="pv-count-chip">{totalText || rows.length}</span>
        </div>
        {statusText && (
          <span className={`pv-status-chip ${hasError ? "is-err" : "is-ok"}`}>
            <span className="pv-dot" />
            {statusText}
          </span>
        )}
      </div>
    </div>
  );
}

function AstTreeView({ content }) {
  const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
  const lines = text.split("\n").filter((l) => l.trim() !== "");

  return (
    <div className="pv-card" style={{ overflow: "visible", height: "auto" }}>
      <div className="pv-card-head">
        <span>Abstract Syntax Tree (AST)</span>
        <span className="pv-mini-tag">Tree Structure</span>
      </div>
      <div className="pv-ast-body">
        {lines.map((line, i) => {
          const indentMatch = line.match(/^(\s*)/);
          const spaces = indentMatch ? indentMatch[1].length : 0;
          const clean = line.trim();
          const isNodeHeader = clean.endsWith(":") || /^[A-Z][A-Za-z0-9_]+/.test(clean);

          return (
            <div
              key={i}
              className="pv-ast-line"
              style={{ paddingLeft: `${12 + spaces * 8}px` }}
            >
              {spaces > 0 && <span className="pv-tree-guide">├─</span>}
              <span className={isNodeHeader ? "pv-ast-node" : "pv-ast-leaf"}>{clean}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SymbolTableView({ content }) {
  const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

  const dataLines = lines.filter(
    (l) => !/^[-=]+$/.test(l) && !/^(name|symbol|identifier)\s+/i.test(l)
  );
  const parsedRows = dataLines
    .map((l) => l.split(/\s{2,}|\t|\|/).map((c) => c.trim()).filter(Boolean))
    .filter((cols) => cols.length >= 2 && cols.length <= 6);

  if (parsedRows.length >= 1 && !text.toLowerCase().includes("no symbols")) {
    return (
      <div className="pv-table-box">
        <table className="pv-table">
          <thead>
            <tr>
              <th>SYMBOL</th>
              <th>TYPE / KIND</th>
              {parsedRows[0].length > 2 && <th>SCOPE / INFO</th>}
              {parsedRows[0].length > 3 && <th>LINE / OFFSET</th>}
            </tr>
          </thead>
          <tbody>
            {parsedRows.map((cols, idx) => (
              <tr key={idx}>
                <td className="pv-gold">{cols[0]}</td>
                <td>
                  <span className="pv-badge badge-keyword">{cols[1]}</span>
                </td>
                {cols.length > 2 && <td className="pv-muted">{cols[2]}</td>}
                {cols.length > 3 && <td className="pv-muted">{cols[3]}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return <StructuredLinesView title="Symbol Table" badge="Symbols" content={text} />;
}

function CodeLinesBox({ title, badge, content, mode = "default" }) {
  const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
  const lines = text.split("\n").filter((l) => l.trim() !== "");

  return (
    <div className="pv-card" style={{ overflow: "visible", height: "auto" }}>
      <div className="pv-card-head">
        <span>{title}</span>
        {badge && <span className="pv-mini-tag">{badge}</span>}
      </div>
      <div className="pv-lines">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          const isComment = trimmed.startsWith(";") || trimmed.startsWith("//");
          const isLabel = trimmed.endsWith(":") || trimmed.startsWith(".");

          return (
            <div key={idx} className="pv-line">
              <span className="pv-lnum">{idx + 1}</span>
              <span
                className={
                  isComment
                    ? "pv-muted"
                    : isLabel
                    ? "txt-label"
                    : (mode === "tac" || mode === "opt") && /^(t\d+|[a-zA-Z_]\w*)\s*=/.test(trimmed)
                    ? "txt-tac"
                    : "txt-code"
                }
              >
                {line}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function OptimizationView({ content }) {
  if (typeof content === "string") {
    return <StructuredLinesView title="Code Optimization" badge="Optimizer" content={content} mode="opt" />;
  }

  const opt = content || {};
  const hasOpt = Array.isArray(opt.details) && opt.details.length > 0;

  return (
    <div className="pv-stack">
      <div className="pv-summary-bar">
        <div className="pv-summary-left">
          <span className="pv-count-chip">
            {opt.beforeCount ?? 0} → {opt.afterCount ?? 0} instructions
          </span>
          <span className="pv-mini-tag">
            {hasOpt ? `${opt.details.length} optimization(s)` : "No optimization opportunity"}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <CodeLinesBox title="Before" badge="TAC" content={opt.before || ""} mode="tac" />
        <CodeLinesBox title="After" badge="Optimized" content={opt.after || ""} mode="opt" />
      </div>

      {hasOpt && (
        <div className="pv-card" style={{ overflow: "visible", height: "auto" }}>
          <div className="pv-card-head">
            <span>Optimization Details</span>
            <span className="pv-mini-tag">{opt.details.length}</span>
          </div>
          <div className="pv-lines">
            {opt.details.map((d, idx) => (
              <div key={idx} className="pv-line">
                <span className="pv-lnum">{idx + 1}</span>
                <span className="txt-ok">{d}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AssemblyView({ content }) {
  const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
  const lines = text.split("\n").filter((l) => l.trim() !== "");

  const funcCount = lines.filter((l) => /^[a-zA-Z_]\w*:\s*$/.test(l.trim())).length;
  const strCount = lines.filter((l) => /\.(?:string|ascii)|DB\s+"/i.test(l)).length;
  const instCount = lines.filter((l) => {
    const t = l.trim();
    return t && !t.startsWith(";") && !t.startsWith(".") && !t.startsWith("===") && !t.endsWith(":");
  }).length;

  return (
    <div className="pv-stack">
      <div className="pv-summary-bar">
        <div className="pv-summary-left">
          <span className="pv-count-chip">{instCount} assembly instructions</span>
          <span className="pv-mini-tag">{funcCount} function(s)</span>
          <span className="pv-mini-tag">{strCount} string(s)</span>
        </div>
      </div>
      <CodeLinesBox title="Target Assembly" badge="ASM" content={text} mode="asm" />
    </div>
  );
}

function StructuredLinesView({ title, badge, content, mode = "default" }) {
  const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
  const lines = text.split("\n").filter((l) => l.trim() !== "");

  return (
    <div className="pv-card" style={{ overflow: "visible", height: "auto" }}>
      <div className="pv-card-head">
        <span>{title}</span>
        <span className="pv-mini-tag">{badge}</span>
      </div>
      <div className="pv-lines">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          const isError =
            /error|invalid|failed|undeclared|mismatch/i.test(trimmed) && !/^no\s/i.test(trimmed);
          const isOk = /^no\s.*error|valid|passed|success|ok$/i.test(trimmed);
          const isLabel =
            trimmed.endsWith(":") ||
            trimmed.startsWith(".") ||
            trimmed.startsWith("===") ||
            /^L\d+:/.test(trimmed);

          return (
            <div key={idx} className={`pv-line ${isError ? "row-err" : ""}`}>
              <span className="pv-lnum">{idx + 1}</span>
              <span
                className={
                  isError
                    ? "txt-err"
                    : isOk
                    ? "txt-ok"
                    : isLabel
                    ? "txt-label"
                    : (mode === "tac" || mode === "opt") && /^(t\d+|[a-zA-Z_]\w*)\s*=/.test(trimmed)
                    ? "txt-tac"
                    : "txt-code"
                }
              >
                {line}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PhaseTabs({ data, busy = false, onNotify }) {
  const [active, setActive] = useState("tokens");
  const [copied, setCopied] = useState(false);
  const errorPhase = findErrorPhase(data);

  useEffect(() => {
    if (!data) return;
    setActive(findErrorPhase(data) ?? "tokens");
  }, [data]);

  const content = data?.[active];
  const activeLabel = PHASES.find((p) => p.key === active)?.label ?? "";

  async function copyPhaseOutput() {
    if (!content) return;
    const raw = typeof content === "string" ? content : JSON.stringify(content, null, 2);
    await navigator.clipboard.writeText(raw);
    setCopied(true);
    onNotify?.(`Copied ${activeLabel} output`);
    setTimeout(() => setCopied(false), 1800);
  }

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
    statusText = `All ${PHASES.length} Phases Passed`;
    statusClass += " is-pass";
  }

  return (
    <section
      className="phase-card"
      aria-label="Compiler phases"
      style={{
        flex: "1 1 0%",
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div className="phase-head" style={{ flex: "0 0 auto" }}>
        <div className="phase-head-left">
          <h2>Compiler Phases</h2>
          <span className={statusClass} role="status">
            {statusText}
          </span>
        </div>

        {content && (
          <button
            type="button"
            className="copy-phase-btn"
            onClick={copyPhaseOutput}
            title="Copy current phase output"
          >
            {copied ? "✓ Copied" : "Copy"}
          </button>
        )}
      </div>

      <div className="phase-pills" role="tablist" aria-label="Compiler phases" style={{ flex: "0 0 auto" }}>
        {PHASES.map((p) => {
          const state = getPhaseState(p.key, data, errorPhase);
          const isActive = active === p.key;
          return (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(p.key)}
              className={`phase-pill${isActive ? " active" : ""}${state === "error" ? " has-error" : ""}`}
            >
              <span className={`pipe-dot is-${state}`} aria-hidden="true" />
              {p.label}
            </button>
          );
        })}
      </div>

      <div
        className={`phase-body-wrap${content ? "" : " phase-ready"}`}
        role="tabpanel"
        aria-label={activeLabel}
        style={{
          flex: "1 1 0%",
          height: 0,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          display: content ? "block" : "flex",
        }}
      >
        {!content ? (
          <div className="pv-empty">
            No output yet. Click <strong>Run Code</strong> (Ctrl + Enter).
          </div>
        ) : active === "tokens" ? (
          <LexicalView content={content} />
        ) : active === "parse" ? (
          <StructuredLinesView title="Syntax Analysis" badge="Parser" content={content} />
        ) : active === "ast" ? (
          <AstTreeView content={content} />
        ) : active === "symbols" ? (
          <SymbolTableView content={content} />
        ) : active === "semantic" ? (
          <StructuredLinesView title="Semantic Analysis" badge="Type & Scope" content={content} />
        ) : active === "tac" ? (
          <StructuredLinesView title="Three-Address Code (IR)" badge="TAC" content={content} mode="tac" />
        ) : active === "optimize" ? (
          <OptimizationView content={content} />
        ) : (
          <AssemblyView content={content} />
        )}
      </div>
    </section>
  );
}