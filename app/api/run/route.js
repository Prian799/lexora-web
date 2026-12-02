import { NextResponse } from "next/server";
import { tokenize, formatLexResult } from "../../../lib/compiler/lexer.js";
import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";

export const runtime = "nodejs";

const TIMEOUT_MS = 5000;
const MAX_OUTPUT = 100 * 1024; // 100 KB

// Ekta command chalay, stdout/stderr/exit code ferot dey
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

    child.stdout.on("data", (d) => {
      if (stdout.length < MAX_OUTPUT) stdout += d.toString();
    });
    child.stderr.on("data", (d) => {
      if (stderr.length < MAX_OUTPUT) stderr += d.toString();
    });

    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr: `'${cmd}' chalano jayni: ${e.message}\n(Tool install ba PATH check koro)`,
        code: -1,
        timedOut: false,
      });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, code, timedOut });
    });

    child.stdin.on("error", () => {}); // program stdin na porle crash na hoy
    child.stdin.write(input);
    child.stdin.end();
  });
}

export async function POST(req) {
  const { language, code, stdin = "" } = await req.json();

  const lexResult = tokenize(code, language);

  if (!["c", "cpp", "java"].includes(language)) {
    return NextResponse.json({ output: "Unsupported language" }, { status: 400 });
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "compiler-"));
  const isWin = process.platform === "win32";
  let output = "";

  try {
    let compile;
    let runCmd;
    let runArgs;

    if (language === "c" || language === "cpp") {
      const file = language === "c" ? "main.c" : "main.cpp";
      const exe = isWin ? "main.exe" : "main";
      await fs.writeFile(path.join(dir, file), code);

      compile = await runCommand(language === "c" ? "gcc" : "g++", [file, "-o", exe], {
        cwd: dir,
        timeout: 15000,
      });
      runCmd = path.join(dir, exe);
      runArgs = [];
    } else {
      // Java: public class-er naam file-er naam-er sathe mile thakte hobe
      const match = code.match(/public\s+class\s+(\w+)/);
      const className = match ? match[1] : "Main";
      await fs.writeFile(path.join(dir, `${className}.java`), code);

      compile = await runCommand("javac", [`${className}.java`], {
        cwd: dir,
        timeout: 15000,
      });
      runCmd = "java";
      runArgs = ["-cp", dir, className];
    }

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

  return NextResponse.json({
    output,
    phases: {
      tokens: formatLexResult(lexResult),
      parse: "Parser ekhono baki",
      ast: "AST ekhono baki",
      symbols: "Symbol table ekhono baki",
      semantic: "Semantic ekhono baki",
      tac: "TAC ekhono baki",
    },
  });
}