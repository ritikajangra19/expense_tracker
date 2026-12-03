// PostToolUse hook: lint the TypeScript file Claude just edited and report problems back.
// Exit 2 sends stderr to Claude as feedback; exit 0 stays silent.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  const project = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  let file = "";
  try {
    file = JSON.parse(input || "{}").tool_input?.file_path ?? "";
  } catch {
    process.exit(0);
  }
  const relative = path.relative(project, file);
  const inProject = relative && !relative.startsWith("..") && !path.isAbsolute(relative);
  if (!inProject || !/\.(ts|tsx|mjs)$/.test(file) || relative.includes("node_modules")) process.exit(0);

  const eslint = path.join(project, "node_modules", "eslint", "bin", "eslint.js");
  if (!existsSync(eslint)) process.exit(0);
  try {
    execFileSync(process.execPath, [eslint, "--no-warn-ignored", "--max-warnings=0", file], {
      cwd: project,
      stdio: "pipe",
      timeout: 60_000,
    });
  } catch (error) {
    const output = `${error.stdout ?? ""}${error.stderr ?? ""}`.trim();
    console.error(`ESLint found problems in ${relative}:\n${output.slice(0, 3000)}`);
    process.exit(2);
  }
});
