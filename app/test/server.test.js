const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { createServer, SPECS } = require("../src/server");

let server;
let base;

before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test("health check answers ok", async () => {
  const res = await fetch(`${base}/health`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { status: "ok" });
});

test("info reports the service name and version", async () => {
  const body = await (await fetch(`${base}/api/info`)).json();
  assert.strictEqual(body.service, "bmw-m4-site");
  assert.ok(body.version);
});

test("the M4 Competition makes 503 hp", async () => {
  const body = await (await fetch(`${base}/api/specs`)).json();
  assert.strictEqual(body.horsepower, 503);
  assert.strictEqual(body.horsepower, SPECS.horsepower);
});

test("home page is the M4 site", async () => {
  const res = await fetch(`${base}/`);
  assert.strictEqual(res.status, 200);
  assert.match(await res.text(), /BMW M4/);
});

test("unknown pages return 404", async () => {
  const res = await fetch(`${base}/../../etc/passwd`);
  assert.strictEqual(res.status, 404);
});
