import test from "node:test";
import assert from "node:assert/strict";
import worker from "../.dist/index.js";

test("GET /health returns ok status and workers-ai provider", async () => {
  const res = await worker.fetch(new Request("https://example.com/health"), {
    AI: { run: async () => ({ response: "ok" }) },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, "ok");
  assert.equal(body.provider, "cloudflare-workers-ai");
});

test("POST /api/bible-guide validates missing question", async () => {
  const res = await worker.fetch(
    new Request("https://example.com/api/bible-guide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "   " }),
    }),
    { AI: { run: async () => ({ response: "unused" }) } }
  );
  assert.equal(res.status, 400);
});

test("POST /api/bible-guide invokes env.AI.run with context verses", async () => {
  let capturedArgs = null;
  const mockEnv = {
    AI: {
      run: async (model, input) => {
        capturedArgs = { model, input };
        return { response: "Based on Psalm 23:1 (WEB), the Lord is your shepherd." };
      },
    },
  };

  const res = await worker.fetch(
    new Request("https://example.com/api/bible-guide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "What does Psalm 23 say about care?",
        tradition: "All Christians",
        edition: "WEB",
        contextVerses: [
          { reference: "Psalm 23:1", text: "Yahweh is my shepherd: I shall lack nothing.", edition: "WEB" },
        ],
      }),
    }),
    mockEnv
  );

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.match(data.answer, /Psalm 23:1/);
  assert.equal(capturedArgs.model, "@cf/meta/llama-3.3-70b-instruct-fp8-fast");
  assert.deepEqual(data.citations, ["Psalm 23:1"]);
});
