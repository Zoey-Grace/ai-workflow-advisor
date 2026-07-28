/**
 * Run all project tests sequentially.
 * Run: node tests/run-all-tests.js
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const nodeBin = process.execPath;

const testDir = __dirname;
const tests = fs
  .readdirSync(testDir)
  .filter((file) => file.endsWith(".test.js"))
  .sort((a, b) => {
    if (a === "v0.9-e2e.test.js") return -1;
    if (b === "v0.9-e2e.test.js") return 1;
    if (a === "v1.0-mvp-e2e.test.js") return 1;
    if (b === "v1.0-mvp-e2e.test.js") return -1;
    return a.localeCompare(b);
  });

const results = [];

console.log("Running all tests...\n");

tests.forEach((file) => {
  const filePath = path.join(testDir, file);
  process.stdout.write(`→ ${file} ... `);

  try {
    execSync(`"${nodeBin}" "${filePath}"`, { stdio: "pipe", encoding: "utf8" });
    results.push({ file, status: "PASSED" });
    console.log("PASSED");
  } catch (error) {
    results.push({ file, status: "FAILED", output: error.stdout || error.message });
    console.log("FAILED");
  }
});

console.log("\nSummary");
results.forEach((result) => {
  console.log(`- ${result.file}: ${result.status}`);
});

const failed = results.filter((result) => result.status === "FAILED");

if (failed.length) {
  console.log("\nFailures");
  failed.forEach((result) => {
    console.log(`\n${result.file}`);
    console.log(result.output || "No output");
  });
  process.exit(1);
}

console.log("\nAll tests passed.");
