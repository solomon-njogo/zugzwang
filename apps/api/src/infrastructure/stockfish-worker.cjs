const readline = require("node:readline");

delete globalThis.fetch;

globalThis.postMessage = (line) => {
  process.stdout.write(String(line) + "\n");
};

globalThis.close = () => {
  process.exit(0);
};

const engineScript = process.argv[2];
require(engineScript);

const rl = readline.createInterface({
  input: process.stdin,
  terminal: false,
});

rl.on("line", (line) => {
  const cmd = line.trim();
  if (cmd && typeof globalThis.onmessage === "function") {
    globalThis.onmessage({ data: cmd });
  }
});
