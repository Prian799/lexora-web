import { NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { tokenize, formatLexResult } from "../../../lib/compiler/lexer.js";
import { parseProgram, printAST, formatSyntax } from "../../../lib/compiler/parser.js";
import { formatSymbolTable } from "../../../lib/compiler/symbolTable.js";
import { analyze, parseCompilerDiagnostics, formatSemantic } from "../../../lib/compiler/semantic.js";
import { generateTAC } from "../../../lib/compiler/tac.js";
import { optimizeTAC } from "../../../lib/compiler/optimizer.js";

export const runtime = "nodejs";

const TIMEOUT_MS = 5000;
const MAX_OUTPUT = 100 * 1024;

function runCommand(cmd, args, { cwd, input = "", timeout = TIMEOUT_MS }) {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let child;

    try {
      child = spawn(cmd, args, { cwd });
    } catch (e) {
      return resolve({ stdout: "", stderr: e.message, code: -1, timedOut: false });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeout);

    child.stdout.on("data", (d) => { if (stdout.length < MAX_OUTPUT) stdout += d.toString(); });
    child.stderr.on("data", (d) => { if (stderr.length < MAX_OUTPUT) stderr += d.toString(); });

    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr: `Could not run '${cmd}': ${e.message}\n(Check that the tool is installed and on your PATH)`,
        code: -1,
        timedOut: false,
      });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, code, timedOut });
    });

    child.stdin.on("error", () => {});
    child.stdin.write(input);
    child.stdin.end();
  });
}

// assembly theke directive line bad diye clean kora
function cleanAsm(text) {
  return text
    .split("\n")
    .filter((l) => !/^\s+\.(?!string|ascii|long|quad|zero|byte|value|double|float)\w+/.test(l))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function POST(req) {
  const { language, code, stdin = "" } = await req.json();

  if (!["c", "cpp", "java"].includes(language)) {
    return NextResponse.json({ output: "Unsupported language" }, { status: 400 });
  }

  // ===== Phase 1-4: amader nijer compiler front-end =====
  const lex = tokenize(code, language);
  const parsed = parseProgram(lex.tokens, language);
  const syntaxOk = parsed.errors.length === 0;

  const phases = {
    tokens: formatLexResult(lex),
    parse: formatSyntax(parsed),
    ast: (syntaxOk ? "" : "(Partial AST: the code has syntax errors)\n\n") + printAST(parsed.ast),
  };

  let sem = null;
  let ownTac = "";
  let optimizedTac = null;

  if (syntaxOk) {
    sem = analyze(parsed.ast, language);
    phases.symbols = formatSymbolTable(sem.table);
    ownTac = generateTAC(parsed.ast);
    optimizedTac = optimizeTAC(ownTac);
  } else {
    phases.symbols = "Skipped: fix the syntax errors first (see the 2. Syntax tab).";
    ownTac = "Skipped: fix the syntax errors first (see the 2. Syntax tab).";
    optimizedTac = "Skipped: fix the syntax errors first (see the 2. Syntax tab).";
  }

  // ===== Real compile + run =====
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "compiler-"));
  const isWin = process.platform === "win32";
  let output = "";
  let compilerDiags = [];
  let backendIR = "";

  try {
    let compile;
    let runCmd;
    let runArgs;

    if (language === "c" || language === "cpp") {
      const file = language === "c" ? "main.c" : "main.cpp";
      const cc = language === "c" ? "gcc" : "g++";
      const exe = isWin ? "main.exe" : "main";
      await fs.writeFile(path.join(dir, file), code);

      compile = await runCommand(cc, [file, "-Wall", "-o", exe, "-lm"], { cwd: dir, timeout: 15000 });
      runCmd = path.join(dir, exe);
      runArgs = [];

      if (compile.code === 0) {
        const s = await runCommand(cc, ["-S", "-O0", file, "-o", "main.s"], { cwd: dir, timeout: 15000 });
        if (s.code === 0) {
          const asm = await fs.readFile(path.join(dir, "main.s"), "utf8");
          backendIR = `==== Real compiler output: assembly (${cc} -S) ====\n` + cleanAsm(asm);
        }
      }
    } else {
      const match = code.match(/public\s+class\s+(\w+)/);
      const className = match ? match[1] : "Main";
      await fs.writeFile(path.join(dir, `${className}.java`), code);

      compile = await runCommand("javac", ["-Xlint", `${className}.java`], { cwd: dir, timeout: 15000 });
      runCmd = "java";
      runArgs = ["-cp", dir, className];

      if (compile.code === 0) {
        const jp = await runCommand("javap", ["-c", "-p", "-cp", dir, className], { cwd: dir, timeout: 15000 });
        backendIR = "==== Real compiler output: JVM bytecode (javap -c) ====\n" + (jp.stdout || jp.stderr);
      }
    }

    compilerDiags = parseCompilerDiagnostics(compile.stderr);

    if (compile.code !== 0) {
      output = "Compilation Error:\n" + (compile.stderr || compile.stdout);
    } else {
      const result = await runCommand(runCmd, runArgs, { cwd: dir, input: stdin });
      output = result.stdout;
      if (result.stderr) output += "\n" + result.stderr;
      if (result.timedOut) output += "\n[Time limit exceeded: 5s]";
      else if (result.code !== 0) output += `\n[Exit code: ${result.code}]`;
    }
  } catch (e) {
    output = "Server error: " + e.message;
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }

  phases.semantic = formatSemantic(sem ? sem.diags : [], compilerDiags, syntaxOk);
  phases.tac = "==== Three Address Code (generated by our compiler) ====\n" + ownTac;
  phases.optimize = optimizedTac;
  phases.assembly =
    backendIR ||
    "No assembly or bytecode was generated.\nThe real compiler rejected the code, so fix the compilation errors first.";

  return NextResponse.json({ output, phases });
}