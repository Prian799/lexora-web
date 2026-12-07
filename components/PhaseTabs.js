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

export default function PhaseTabs({ data }) {
  const [active, setActive] = useState("tokens");

  // On a new result: open the error tab if there is one, otherwise the first tab
  useEffect(() => {
    if (!data) return;
    setActive(findErrorPhase(data) ?? "tokens");
  }, [data]);

  const content = data?.[active];

  return (
    <div className="mt-4">
      <div className="flex gap-2 flex-wrap">
        {PHASES.map((p) => {
          const hasError = findErrorPhase(data) === p.key;
          return (
            <button
              key={p.key}
              onClick={() => setActive(p.key)}
              className={`px-3 py-1 rounded ${
                active === p.key
                  ? "bg-blue-600 text-white"
                  : hasError
                  ? "bg-red-200 text-red-900"
                  : "bg-gray-200 text-black"
              }`}
            >
              {p.label}
              {hasError ? " ⚠" : ""}
            </button>
          );
        })}
      </div>
      <pre className="mt-2 p-3 bg-gray-900 text-green-300 rounded min-h-[150px] overflow-auto">
        {content
          ? typeof content === "string"
            ? content
            : JSON.stringify(content, null, 2)
          : "No output yet. Click Run."}
      </pre>
    </div>
  );
}