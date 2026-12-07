"use client";
import { useState } from "react";
import CodeEditor from "../components/CodeEditor";
import PhaseTabs from "../components/PhaseTabs";

const TEMPLATES = {
  c: `#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}\n`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n`,
};

const EXAMPLES = {
  c: {
    "Hello World": TEMPLATES.c,
    "Valid: arithmetic": `#include <stdio.h>\n\nint main() {\n    int a = 5;\n    int b = 10;\n    int c = a + b * 2;\n    printf("%d\\n", c);\n    return 0;\n}\n`,
    "Error: undeclared": `#include <stdio.h>\n\nint main() {\n    x = 5;\n    return 0;\n}\n`,
    "Error: redeclaration": `int main() {\n    int a = 1;\n    int a = 2;\n    return 0;\n}\n`,
    "Error: scope": `int main() {\n    {\n        int y = 1;\n    }\n    y = 2;\n    return 0;\n}\n`,
    "Error: type mismatch": `int main() {\n    int n = "hello";\n    return 0;\n}\n`,
    "Error: syntax": `#include <stdio.h>\n\nint main() {\n    printf("hi")\n    return 0;\n}\n`,
    "Error: lexical": `int main() {\n    int x = 5 @ 3;\n    return 0;\n}\n`,
  },
  cpp: {
    "Hello World": TEMPLATES.cpp,
    "Valid: loop": `#include <iostream>\nusing namespace std;\n\nint main() {\n    int sum = 0;\n    for (int i = 1; i <= 5; i++) {\n        sum = sum + i;\n    }\n    cout << sum << endl;\n    return 0;\n}\n`,
    "Error: undeclared": `#include <iostream>\nusing namespace std;\n\nint main() {\n    x = 5;\n    return 0;\n}\n`,
    "Error: redeclaration": `int main() {\n    int a = 1;\n    int a = 2;\n    return 0;\n}\n`,
    "Error: syntax": `#include <iostream>\nusing namespace std;\n\nint main() {\n    int a = 5\n    cout << a;\n    return 0;\n}\n`,
    "Error: lexical": `int main() {\n    int x = 5 @ 3;\n    return 0;\n}\n`,
  },
  java: {
    "Hello World": TEMPLATES.java,
    "Valid: loop": `public class Main {\n    public static void main(String[] args) {\n        int sum = 0;\n        for (int i = 1; i <= 5; i++) {\n            sum = sum + i;\n        }\n        System.out.println(sum);\n    }\n}\n`,
    "Error: undeclared": `public class Main {\n    public static void main(String[] args) {\n        x = 5;\n    }\n}\n`,
    "Error: type mismatch": `public class Main {\n    public static void main(String[] args) {\n        boolean b = 5;\n    }\n}\n`,
    "Error: syntax": `public class Main {\n    public static void main(String[] args) {\n        int a = 5\n        System.out.println(a);\n    }\n}\n`,
    "Error: lexical": `public class Main {\n    public static void main(String[] args) {\n        int x = 5 @ 3;\n    }\n}\n`,
  },
};

export default function Home() {
  const [language, setLanguage] = useState("c");
  const [code, setCode] = useState(TEMPLATES.c);
  const [stdin, setStdin] = useState("");
  const [output, setOutput] = useState("");
  const [phases, setPhases] = useState(null);
  const [loading, setLoading] = useState(false);

  function changeLanguage(lang) {
    setLanguage(lang);
    setCode(TEMPLATES[lang]);
  }

  async function runCode() {
    setLoading(true);
    setOutput("Running...");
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
    setLoading(false);
  }

  return (
    <main className="p-4 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-3 flex-wrap">
        <h1 className="text-xl font-bold">Mini Online Compiler</h1>

        <select
          value={language}
          onChange={(e) => changeLanguage(e.target.value)}
          className="border rounded px-2 py-1 bg-white text-black"
        >
          <option value="c" className="text-black bg-white">C</option>
          <option value="cpp" className="text-black bg-white">C++</option>
          <option value="java" className="text-black bg-white">Java</option>
        </select>

        <select
          value=""
          onChange={(e) => {
            const ex = EXAMPLES[language]?.[e.target.value];
            if (ex) setCode(ex);
          }}
          className="border rounded px-2 py-1 bg-white text-black"
        >
          <option value="" className="text-black bg-white">Examples...</option>
          {Object.keys(EXAMPLES[language] || {}).map((k) => (
            <option key={k} value={k} className="text-black bg-white">
              {k}
            </option>
          ))}
        </select>

        <button
          onClick={runCode}
          disabled={loading}
          className="bg-green-600 text-white px-4 py-1 rounded disabled:opacity-50"
        >
          {loading ? "Running..." : "Run"}
        </button>
      </div>

      <CodeEditor language={language} value={code} onChange={setCode} />

      <div className="grid md:grid-cols-2 gap-3 mt-3">
        <div>
          <h2 className="font-semibold">Input (stdin)</h2>
          <textarea
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            className="w-full h-28 border rounded p-2 bg-white text-black"
          />
        </div>
        <div>
          <h2 className="font-semibold">Output</h2>
          <pre className="h-28 p-2 bg-black text-white rounded overflow-auto">{output}</pre>
        </div>
      </div>

      <PhaseTabs data={phases} />
    </main>
  );
}