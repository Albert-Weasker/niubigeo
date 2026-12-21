#!/usr/bin/env node
import { runCli } from "../dist/cli/index.js";

runCli(process.argv.slice(2)).then(
  (exitCode) => {
    if (typeof exitCode === "number" && exitCode !== 0) {
      process.exitCode = exitCode;
    }
  },
  (error) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Error: ${message}\n`);
    process.exitCode = 1;
  }
);
