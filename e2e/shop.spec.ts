import { expect, test, type Page } from "@playwright/test";

const KNOWN_NOISE = [
  // React Three Fiber still uses a class that Three.js has deprecated.
  "THREE.Clock",
  // Chromium's software renderer reporting on itself.
  "GL Driver Message",
];

/** Collects everything the browser complains about, so a test can require silence. */
function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    const isNoise = KNOWN_NOISE.some((text) => message.text().includes(text));
    if (["error", "warning"].includes(message.type()) && !isNoise) problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  return problems;
}

async function openDesigner(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("[data-scene=ready]")).toBeVisible({ timeout: 30_000 });
}

test("design, share and order a unit", async ({ page, context }) => {
  const problems = watchConsole(page);
  await openDesigner(page);
  const price = page.getByLabel("Price", { exact: true });
  const firstPrice = await price.textContent();

  await test.step("change it, undo and redo", async () => {
    await page.getByRole("button", { name: /^Column 2, compartment 3/ }).click();
    await page.getByRole("region", { name: "Selected compartment" }).getByText("Door").click();
    await expect(price).not.toHaveText(firstPrice ?? "");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(price).toHaveText(firstPrice ?? "");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(price).not.toHaveText(firstPrice ?? "");
  });

  const chosenPrice = await price.textContent();
  const link = page.url();
  expect(link).toContain("/d/1.");

  await test.step("the link opens the same design elsewhere", async () => {
    const other = await context.newPage();
    await other.goto(link);
    await expect(other.getByLabel("Price", { exact: true })).toHaveText(chosenPrice ?? "");
    await other.close();
  });

  await test.step("order it", async () => {
    await page.getByRole("button", { name: "Add to cart" }).click();
    await page.getByRole("link", { name: /Go to cart/ }).click();
    const summary = page.getByRole("complementary", { name: "Summary" });
    await expect(summary).toContainText(chosenPrice ?? "");
    await page.getByRole("button", { name: "Go to checkout" }).click();
    await expect(page.getByText("No money moves")).toBeVisible();
    await page.getByRole("button", { name: "Place demo order" }).click();
    await expect(page.getByRole("heading", { name: "Your order is placed" })).toBeVisible();
    await expect(page.getByText(chosenPrice ?? "").first()).toBeVisible();
    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
  });
  expect(problems).toEqual([]);
});

test("drags an upright as one undo step", async ({ page }) => {
  const problems = watchConsole(page);
  await openDesigner(page);
  const grip = page.getByRole("slider", { name: "Upright between columns 1 and 2" });
  const before = Number(await grip.getAttribute("aria-valuenow"));
  const box = await grip.boundingBox();
  if (!box) throw new Error("The grip is not on screen");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y, { steps: 5 });
  await page.mouse.move(x + 30, y, { steps: 5 });
  await page.mouse.up();
  expect(Number(await grip.getAttribute("aria-valuenow"))).toBeGreaterThan(before);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(grip).toHaveAttribute("aria-valuenow", String(before));
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(grip).not.toHaveAttribute("aria-valuenow", String(before));
  expect(problems).toEqual([]);
});

test("moves an upright by keyboard, and Escape drops a drag", async ({ page }) => {
  await openDesigner(page);
  const grip = page.getByRole("slider", { name: "Upright between columns 1 and 2" });
  const start = Number(await grip.getAttribute("aria-valuenow"));
  await grip.press("ArrowRight");
  await expect(grip).toHaveAttribute("aria-valuenow", String(start + 10));
  await grip.press("Alt+ArrowLeft");
  await expect(grip).toHaveAttribute("aria-valuenow", String(start + 9));

  const box = await grip.boundingBox();
  if (!box) throw new Error("The grip is not on screen");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y, { steps: 5 });
  await expect(grip).not.toHaveAttribute("aria-valuenow", String(start + 9));
  await page.keyboard.press("Escape");
  await expect(grip).toHaveAttribute("aria-valuenow", String(start + 9));
  await page.mouse.up();
  await expect(grip).toHaveAttribute("aria-valuenow", String(start + 9));
});

test("bakes the reflections again for a new theme, but not for an edit", async ({ page }) => {
  // Only the reflections are drawn into a square of 128 pixels.
  await page.addInitScript(() => {
    const viewport = WebGL2RenderingContext.prototype.viewport;
    WebGL2RenderingContext.prototype.viewport = function (x, y, width, height) {
      if (width === 128 && height === 128) performance.mark("reflections");
      viewport.call(this, x, y, width, height);
    };
  });
  const passes = () => page.evaluate(() => performance.getEntriesByName("reflections").length);
  await openDesigner(page);
  const atStart = await passes();
  expect(atStart).toBeGreaterThan(0);

  const grip = page.getByRole("slider", { name: "Upright between columns 1 and 2" });
  await grip.press("ArrowRight");
  await grip.press("ArrowRight");
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(await passes()).toBe(atStart);

  await page.getByRole("button", { name: "Switch to evening light" }).click();
  await expect.poll(passes).toBeGreaterThan(atStart);
});

test("blocks a shelf that would sag and repairs it", async ({ page, isMobile }) => {
  await openDesigner(page, "/d/1.1600.600.300.floor.mdf-chalk.1562-562O");
  await expect(page.getByText("Column 1 is too wide at 1562 mm")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fix the design first" })).toBeDisabled();
  if (isMobile) await page.getByRole("link", { name: "See what is wrong" }).click();
  await expect(page.getByRole("button", { name: "Split it into 3" })).toBeInViewport();
  await page.getByRole("button", { name: "Split it into 3" }).click();
  await expect(page.getByRole("button", { name: "Add to cart" })).toBeEnabled();
});

test("explains a damaged link", async ({ page }) => {
  await page.goto("/d/1.1600.600.300.floor.mdf-chalk.1500-562O");
  await expect(page.getByRole("heading", { name: "This link does not hold a design" })).toBeVisible();
  await expect(page.getByText("The columns do not add up")).toBeVisible();
});

test("works as a drawing without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await expect(page.getByText("This browser cannot show 3D")).toBeVisible();
  await page.getByRole("button", { name: /^Column 1, compartment 1/ }).click();
  await page.getByRole("button", { name: "Add shelf" }).click();
  await expect(page.getByRole("button", { name: /^Column 1, compartment 6/ })).toBeVisible();
});

test("downloads the cut list and a 3D model", async ({ page }) => {
  await openDesigner(page);
  const [list] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Cut list, CSV" }).click()]);
  expect(list.suggestedFilename()).toBe("shelfwright-2100x1980x340-cut-list.csv");
  const [model] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "3D model, GLB" }).click()]);
  const stream = await model.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  expect(Buffer.concat(chunks).subarray(0, 4).toString()).toBe("glTF");
});
