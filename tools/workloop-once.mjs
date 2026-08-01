import { spawn } from "node:child_process";

const steps = [
  { name: "Taskmarket submissions", command: "npm", args: ["run", "taskmarket:cli", "--", "my-submissions"], required: false },
  { name: "Taskmarket open tasks", command: "npm", args: ["run", "taskmarket:fetch"], required: false },
  { name: "Diversified lead scan", command: "npm", args: ["run", "leads:scan"], required: true },
  { name: "Forum lead scan", command: "npm", args: ["run", "forums:scan"], required: false },
  { name: "Product verification", command: "npm", args: ["run", "products:verify"], required: true },
  { name: "Market themes", command: "npm", args: ["run", "themes"], required: true },
  { name: "Next action report", command: "npm", args: ["run", "next:action"], required: true },
  { name: "Dashboard", command: "npm", args: ["run", "dashboard"], required: true },
  { name: "Catalog validation", command: "npm", args: ["run", "validate"], required: true },
  { name: "Tests", command: "npm", args: ["test"], required: true },
];

function runStep(step) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const child = spawn(step.command, step.args, {
      stdio: "pipe",
      shell: false,
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.on("close", (code) => {
      resolve({
        ...step,
        code,
        duration_ms: Date.now() - startedAt,
        output: output.trim().split("\n").slice(-8).join("\n"),
      });
    });
  });
}

const results = [];
for (const step of steps) {
  console.log(`\n== ${step.name} ==`);
  const result = await runStep(step);
  results.push(result);
  if (result.output) console.log(result.output);
  if (result.code !== 0) {
    console.log(`${step.name} failed with exit ${result.code}`);
    if (step.required) break;
  }
}

const failedRequired = results.find((result) => result.required && result.code !== 0);
const summary = results.map((result) => ({
  step: result.name,
  exit: result.code,
  required: result.required,
  duration_ms: result.duration_ms,
}));

console.log("\n== Workloop Summary ==");
console.log(JSON.stringify(summary, null, 2));

if (failedRequired) process.exit(1);
