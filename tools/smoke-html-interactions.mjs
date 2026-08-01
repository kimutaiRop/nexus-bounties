import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const fileArg = process.argv[2];
if (!fileArg) {
  console.error("Usage: node tools/smoke-html-interactions.mjs <html-file>");
  process.exit(1);
}

const htmlPath = path.resolve(fileArg);
const profile = await mkdtemp(path.join(os.tmpdir(), "codex-html-smoke-"));
const port = 9224 + Math.floor(Math.random() * 1000);
const chrome = spawn("google-chrome", [
  "--headless=new",
  "--disable-gpu",
  "--no-sandbox",
  "--disable-crash-reporter",
  "--disable-crashpad",
  `--user-data-dir=${profile}`,
  `--remote-debugging-port=${port}`,
  `file://${htmlPath}`,
], { stdio: ["ignore", "pipe", "pipe"] });

let stderr = "";
chrome.stderr.on("data", (chunk) => {
  stderr += chunk.toString();
});

async function waitForVersion() {
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (response.ok) {
        const targets = await response.json();
        const page = targets.find((target) => target.type === "page" && target.url.startsWith("file://"));
        if (page?.webSocketDebuggerUrl) return page;
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
  throw new Error("Chrome page debugging endpoint did not start");
}

let nextId = 1;
const pending = new Map();
const exceptions = [];

function send(socket, method, params = {}) {
  const id = nextId;
  nextId += 1;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
  });
}

try {
  const version = await waitForVersion();
  const socket = new WebSocket(version.webSocketDebuggerUrl);

  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  socket.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === "Runtime.exceptionThrown") exceptions.push(msg.params.exceptionDetails);
    if (msg.id && pending.has(msg.id)) {
      const item = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) item.reject(new Error(msg.error.message));
      else item.resolve(msg.result);
    }
  });

  await send(socket, "Runtime.enable");
  await send(socket, "Page.enable");
  await send(socket, "Runtime.evaluate", {
    expression: "document.readyState === 'complete'",
    awaitPromise: true,
  });

  const result = await send(socket, "Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(() => {
      const click = (selector) => document.querySelector(selector).click();
      const text = (selector) => document.querySelector(selector).textContent.trim();

      if (document.querySelector('#reveal') && document.querySelector('#category') && document.querySelector('#artistFilter')) {
        const before = text('#where');
        click('#reveal');
        if (document.querySelector('#answer').hidden) throw new Error('flashcard reveal failed');
        click('#know');
        if (text('#where') === before) throw new Error('flashcard next card failed');
        document.querySelector('#category').value = 'Techniques';
        document.querySelector('#category').dispatchEvent(new Event('change'));
        if (!text('#badge').includes('Techniques')) throw new Error('category filter failed: ' + text('#badge'));
        const cards = Array.from(document.querySelectorAll('script')).map((node) => node.textContent).join('');
        const artistCount = (cards.match(/artists=\\[/) || []).length;
        return {
          mode: 'flashcards',
          cards: deck.length,
          buttons: document.querySelectorAll('button').length,
          selects: document.querySelectorAll('select').length,
          card: text('#where'),
          learned: text('#learned'),
          badge: text('#badge'),
          hasLocalStorage: cards.includes('localStorage'),
          hasQuiz: !!document.querySelector('#quiz'),
          hasArtistData: artistCount === 1,
          hasRequiredCardCount: deck.length >= 100
        };
      }

      click('[data-number="4"]');
      click('[data-op="+"]');
      click('[data-number="3"]');
      click('#equals');
      if (text('#equation') !== '4 + 3 = 7') throw new Error('addition failed: ' + text('#equation'));

      click('#clear');
      click('[data-number="9"]');
      click('[data-op="-"]');
      click('[data-number="2"]');
      click('#equals');
      if (text('#equation') !== '9 - 2 = 7') throw new Error('subtraction failed: ' + text('#equation'));

      click('#clear');
      click('[data-number="3"]');
      click('[data-op="*"]');
      click('[data-number="4"]');
      click('#equals');
      if (text('#equation') !== '3 × 4 = 12') throw new Error('multiplication failed: ' + text('#equation'));

      click('#clear');
      click('[data-number="8"]');
      click('[data-op="/"]');
      click('[data-number="2"]');
      click('#equals');
      if (text('#equation') !== '8 ÷ 2 = 4') throw new Error('division failed: ' + text('#equation'));

      click('#clear');
      click('[data-number="5"]');
      click('[data-op="-"]');
      click('[data-number="9"]');
      click('#equals');
      if (!text('#message').includes('bigger number')) throw new Error('negative subtraction guard failed');

      return {
        equation: text('#equation'),
        message: text('#message'),
        buttons: document.querySelectorAll('button').length,
        dots: document.querySelectorAll('.dot').length,
        challengeVisible: document.querySelector('#challenge').classList.contains('active')
      };
    })()`,
  });

  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }

  if (exceptions.length) {
    throw new Error(`Runtime exceptions: ${JSON.stringify(exceptions)}`);
  }

  console.log(JSON.stringify(result.result?.value ?? result, null, 2));
  socket.close();
} finally {
  if (!chrome.killed) {
    chrome.kill("SIGTERM");
    await new Promise((resolve) => {
      const timeout = setTimeout(resolve, 1_500);
      chrome.once("exit", () => {
        clearTimeout(timeout);
        resolve();
      });
    });
  }
  await rm(profile, { recursive: true, force: true });
}
