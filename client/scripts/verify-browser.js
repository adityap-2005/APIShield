import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const password = "Local journey password!";

async function verifyWorkspace(page, origin, width) {
  const email = `browser-${width}@example.test`;
  const organizationName = `Browser Workspace ${width}`;
  const button = (name) => page.getByRole("button", { name, exact: true });
  const dialog = () => page.getByRole("dialog");

  await page.goto(`${origin}/register`);
  await page.getByLabel("Full Name", { exact: true }).fill("Browser Tester");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel(/^Password \(min 8 chars\)$/).fill(password);
  await page.getByLabel("Confirm Password", { exact: true }).fill("Incorrect confirmation");
  await button("Create account").click();
  await page.getByRole("alert").getByText("Passwords do not match.").waitFor();
  await page.getByLabel("Confirm Password", { exact: true }).fill(password);
  await button("Create account").click();
  await page.getByRole("heading", { name: "Account created successfully!" }).waitFor();

  await page.goto(`${origin}/login`);
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Incorrect password!");
  await button("Sign in").click();
  await page.getByRole("alert").waitFor();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button("Sign in").click();
  await page.waitForURL("**/dashboard");

  await button("New Organization").first().click();
  await dialog().getByLabel("Workspace Name *", { exact: true }).fill(organizationName);
  await dialog().getByRole("button", { name: "Create Workspace", exact: true }).click();
  await page.waitForURL("**/org/*/overview");
  const workspace = new URL(page.url()).pathname.replace(/\/overview$/, "");

  await page.goto(`${origin}${workspace}/projects`);
  await button("Create Project").first().click();
  await dialog().getByLabel("Project Name *", { exact: true }).fill("Orders API");
  await dialog().getByRole("button", { name: "Create Project", exact: true }).click();
  await dialog().waitFor({ state: "hidden" });
  await page.getByText("Orders API", { exact: true }).waitFor();

  await page.goto(`${origin}${workspace}/upstream-apis`);
  await page.getByText("No upstream APIs yet", { exact: true }).waitFor();
  await button("Add Upstream API").first().click();
  await dialog().getByLabel("New integration name *", { exact: true }).fill("Fulfilment");
  await dialog().getByLabel("API Name *", { exact: true }).fill("Order status");
  await dialog().getByLabel("Base URL *", { exact: true }).fill("https://orders.example.test");
  await dialog().getByRole("button", { name: "Create integration and add API" }).click();
  await dialog().waitFor({ state: "hidden" });
  await page.getByText("Order status", { exact: true }).filter({ visible: true }).waitFor();

  await page.goto(`${origin}${workspace}/api-keys`);
  await button("Generate API Key").first().click();
  await dialog().getByLabel("Key Name *", { exact: true }).fill("Browser gateway reader");
  await dialog().getByRole("button", { name: "Generate Key", exact: true }).click();
  const secret = dialog().getByText(/^aps_[A-Za-z0-9_-]+$/);
  await secret.waitFor();
  const apiKey = await secret.textContent();
  await dialog().getByRole("button", { name: "I have saved my key" }).click();
  assert.equal(await page.getByText(apiKey, { exact: true }).count(), 0, "The closed dialog should never render the full key");

  await page.goto(`${origin}${workspace}/test-api`);
  const keyInput = page.getByLabel("API key (required)", { exact: true });
  const send = button("Send Request");
  await send.waitFor();
  assert.equal(await send.isDisabled(), true);
  await keyInput.fill("aps_invalid_fixture");
  await send.click();
  await page.getByText(/invalid api key/i).first().waitFor();
  await keyInput.fill(apiKey);
  await send.click();
  await page.getByText(/"fixture"/).first().waitFor();
  await page.reload();
  await keyInput.waitFor();
  assert.equal(await keyInput.inputValue(), "", "Reload must clear the full key while keeping the session");

  const projectSelector = button("Select project");
  await projectSelector.click();
  await button("New Project").click();
  await dialog().getByLabel("Project Name *", { exact: true }).fill("Empty project");
  await dialog().getByRole("button", { name: "Create Project", exact: true }).click();
  await dialog().waitFor({ state: "hidden" });
  await page.getByText("Select an upstream API.", { exact: true }).waitFor();
  assert.equal(await projectSelector.getAttribute("title"), "Empty project");
  await projectSelector.click();
  await button("Orders API").click();
  await button("Copy endpoint").waitFor();

  await page.goto(`${origin}/settings/personal`);
  await button("Sign out all devices").click();
  await dialog().getByRole("button", { name: "Sign out all devices", exact: true }).click();
  await page.waitForURL("**/login");
  await page.goto(`${origin}${workspace}/test-api`);
  await page.waitForURL("**/login");
}

export async function verifyBrowserJourneys({ origin, backend }) {
  const address = new URL(origin);
  process.env.VITE_API_BASE_URL = "/api/v1";
  const vite = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    server: {
      host: address.hostname,
      port: Number(address.port),
      strictPort: true,
      proxy: { "/api/v1": backend },
    },
  });
  let browser;
  try {
    await vite.listen();
    browser = await chromium.launch({ channel: process.env.E2E_BROWSER_CHANNEL || "chrome" });
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      try {
        await verifyWorkspace(page, origin, width);
        assert.deepEqual(errors, []);
        console.log(`Browser journey passed at ${width}px`);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser?.close();
    await vite.close();
  }
}
