#!/usr/bin/env node
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const preview = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"], {
  stdio: "pipe",
});

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch("http://127.0.0.1:4173/words-worth-knowing/");
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await delay(250);
  }
  throw new Error("Preview server did not start");
}

function fail(message) {
  throw new Error(message);
}

try {
  await waitForServer();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:4173/words-worth-knowing/", { waitUntil: "networkidle" });

  const rendered = await page.locator("[data-term-id]").count();
  if (rendered !== 408) fail(`Expected 408 rendered terms, found ${rendered}`);

  const target = page.locator('[data-term-id="goodhart"]');
  await target.locator('input[type="checkbox"]').click();
  await page.getByRole("status").getByText("Moved to Known").waitFor();
  if (await page.locator('[data-term-id="goodhart"]').count()) {
    fail("Checked-off term stayed in the learning list");
  }

  const remaining = await page.locator("[data-term-id]").count();
  if (remaining !== 407) fail(`Expected 407 learning terms after check-off, found ${remaining}`);

  await page.getByRole("tab", { name: /Known 1/ }).click();
  const knownCount = await page.locator("[data-term-id]").count();
  if (knownCount !== 1) fail(`Expected 1 known term, found ${knownCount}`);
  if ((await page.locator("[data-term-id]").first().getAttribute("data-term-id")) !== "goodhart") {
    fail("Known tab did not show the checked-off term");
  }

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("tab", { name: /Known 1/ }).click();
  if ((await page.locator("[data-term-id]").count()) !== 1) fail("Known state did not persist after reload");

  await page.locator('[data-term-id="goodhart"] input[type="checkbox"]').click();
  await page.getByRole("tab", { name: /Learning 408/ }).click();
  if ((await page.locator("[data-term-id]").count()) !== 408) fail("Unchecking did not restore the term");
  if (!(await page.locator('[data-term-id="goodhart"]').count())) fail("Restored term missing from learning list");

  await browser.close();
  console.log("App verification passed: 408 terms render, known tracking persists, uncheck restores.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  preview.kill("SIGTERM");
  setTimeout(() => process.exit(process.exitCode ?? 0), 300);
}
