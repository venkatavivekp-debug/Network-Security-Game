// Run against a disposable local database only. Each pass creates three users.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

async function run(browser) {
  const suffix = randomUUID().slice(0, 8);
  const password = randomUUID() + "Aa1!";
  const errors = [];
  const click = (p, name) => p.getByText(name, { exact: true }).click();
  async function session(name, role) {
    const p = await browser.newPage({
      baseURL: "http://127.0.0.1:5173", timezoneId: "Asia/Tokyo", reducedMotion: "reduce"
    });
    p.setDefaultTimeout(12000);
    p.on("console", msg => {
      if (msg.type() === "error" && !/status of (400|403)/.test(msg.text())) errors.push(msg.text());
    });
    p.on("pageerror", e => errors.push(e.message));
    p.on("requestfailed", req => { if (!req.failure()?.errorText.includes("ERR_ABORTED")) errors.push(req.url()); });
    p.on("response", r => {
      if (r.status() < 400) return;
      if (r.status() === 400 && r.url().includes("/puzzle/solve/")) return;
      if (r.status() === 403 && r.url().includes("/admin/release-message")) return;
      errors.push(r.status() + " " + r.url());
    });
    await p.goto("/login");
    if (role) await click(p, "Register");
    await p.locator("input").first().fill(name);
    await p.locator("input[type=password]").fill(role ? password : process.env.TEST_ADMIN_PASSWORD);
    if (role) {
      await p.locator("select").selectOption(role);
      await p.locator("button[type=submit]").click();
      await p.locator("select").waitFor({state:"detached"});
    }
    await p.locator("button[type=submit]").click();
    await p.waitForURL(role ? "**/simulation" : "**/admin");
    if (role) await click(p, "Messaging");
    await p.reload();
    await p.getByRole("button",{name:"Logout"}).waitFor();
    return p;
  }

  const bob = "bob" + suffix;
  const s = await session("alice" + suffix, "SENDER");
  const r = await session(bob, "RECEIVER");
  const x = await session("other" + suffix, "RECEIVER");
  const admin = await session(process.env.TEST_ADMIN);
  async function send(mode, type) {
    await s.getByLabel("Receiver username").fill(bob);
    await s.locator("select").first().selectOption(mode);
    if (type) await s.locator("select").last().selectOption(type);
    await s.locator("textarea").fill("Payload " + (type || mode));
    const sent = s.waitForResponse("**/message/send");
    await click(s, "Send message");
    const id = (await (await sent).json()).data.messageId;
    const challenge = type && r.waitForResponse("**/puzzle/" + id);
    await r.reload();
    await r.getByText("Message #" + id, {exact:true}).waitFor();
    if (!challenge) return;
    const c = (await (await challenge).json()).data;
    assert.match(c.expiresAt, /(Z|[+-]\d\d:\d\d)$/);
    assert(Date.parse(c.expiresAt) > Date.now());
    return c;
  }
  async function decrypt(label) {
    await click(r, "Decrypt");
    await r.getByText("Payload " + label, {exact:true}).waitFor();
    console.log(label, "decrypted");
  }
  async function answer(value, status = 200) {
    await r.locator("input").last().fill(String(value));
    const response = r.waitForResponse("**/puzzle/solve/*");
    await click(r, "Submit answer");
    assert.equal((await response).status(), status);
    await r.waitForTimeout(400);
  }
  for (const mode of ["NORMAL", "SHCS", "ADAPTIVE"]) {
    await send(mode);
    await decrypt(mode);
  }
  await x.reload();
  await x.getByText("Inbox", {exact:true}).waitFor();
  assert.equal(await x.getByText("Decrypt", {exact:true}).count(), 0);
  for (const type of ["ARITHMETIC", "PATTERN", "POW_SHA256", "ENCODED"]) {
    const c = await send("CPHS", type);
    const q = c.challenge;
    if (type === "ARITHMETIC") {
      const terms = q.replaceAll(" - ", " + -").split(" + ");
      await answer(terms.reduce((sum,t) => sum + t.split(" * ").reduce((a,b) => a * Number(b),1),0));
    } else if (type === "PATTERN") {
      const [a,b,h,d] = q.split(", ").map(Number);
      await answer(d + (b-a === h-b ? b-a : h+b === d ? h : d*(b/a-1)));
    } else if (type === "POW_SHA256") {
      await click(r, "Run nonce search");
      await r.getByRole("button",{name:"Decrypt",disabled:false}).waitFor({timeout:120000});
    } else {
      for (let i = 0; i < c.attemptsAllowed; i++) await answer("incorrect",400);
      await r.getByText("HELD",{exact:true}).first().waitFor();
      await admin.reload();
      const row = admin.locator(".cc-held").filter({hasText:"#"+c.messageId});
      await click(row, "Release");
      await admin.locator("input[type=password]").fill(process.env.TEST_ADMIN_PASSWORD);
      await click(admin, "Confirm and retry");
      await row.waitFor({state:"detached"});
      await r.reload();
      await r.getByText("Submit answer",{exact:true}).waitFor();
      assert(await r.getByText("Decrypt",{exact:true}).isDisabled());
      await answer(Buffer.from(q,"base64").toString());
    }
    await decrypt(type);
  }
  await send("CPHS","ENCODED");
  // Advance only the browser clock; server expiry has separate service tests.
  await r.clock.install();
  await r.clock.fastForward(310000);
  await r.getByText(/Challenge window expired/).waitFor();
  assert(await r.getByText("Submit answer",{exact:true}).isDisabled());
  await s.goto("/simulation");
  const launched = s.waitForResponse("**/simulation/run");
  await click(s, "Launch Simulation");
  const saved = await launched;
  assert(saved.ok());
  const id = (await saved.json()).data.simulationRunId;
  await click(s,"Recent runs");
  await s.getByText(new RegExp("^#" + id + " ")).first().waitFor();
  assert((await (await s.request.get("/simulation/history")).json()).data.length);
  await s.goto("/evaluation");
  await click(s,"Compare modes");
  await s.getByText("0.547",{exact:true}).first().waitFor();
  for (const p of [s,r,x,admin]) {
    for (const width of [1280,390]) {
      await p.setViewportSize({width,height:850});
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),width);
    }
    await p.getByRole("button",{name:"Logout"}).click();
    await p.waitForURL("**/login");
  }
  assert.deepEqual(errors, []);
  console.log("Workflow passed");
}

(async () => {
  assert(process.env.TEST_ADMIN && process.env.TEST_ADMIN_PASSWORD);
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try { await run(browser); } finally { await browser.close(); }
})().catch(e => {console.error(e); process.exitCode = 1;});
