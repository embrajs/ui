import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import type { CheckReport } from "@embra/stage";
import { type Browser, chromium, type Page } from "playwright";
import { build, createServer, preview } from "vite";

const stageRoot = fileURLToPath(new URL("../stages", import.meta.url));

async function launchBrowser(): Promise<Browser> {
  try {
    return await chromium.launch();
  } catch {
    return await chromium.launch({ channel: "chrome" });
  }
}

async function fetchCheckReport(page: Page, url: string): Promise<CheckReport> {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const reportEl = page.locator('#stage-report[data-stage-check="done"]');
  await reportEl.waitFor({ state: "attached", timeout: 25_000 });
  const text = await reportEl.textContent();
  assert(text, `Missing report JSON at ${url}`);
  return JSON.parse(text) as CheckReport;
}

async function runDevSuite(browser: Browser, baseUrl: string): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  try {
    // 1. Run @embra/stage ?check=1 across ALL stages -> verify 0 errors & 0 scope leaks!
    const report = await fetchCheckReport(page, `${baseUrl}?check=1`);
    assert.equal(report.fileErrors.length, 0, `Stage file errors: ${JSON.stringify(report.fileErrors)}`);
    assert(report.matched >= 10, `Expected >= 10 scenes, got ${report.matched}`);
    assert.equal(report.ok, true, `Stage check failed: ${JSON.stringify(report.scenes, null, 2)}`);
    for (const sc of report.scenes) {
      assert.equal(sc.status, "pass", `Scene ${sc.id} failed: ${JSON.stringify(sc)}`);
      assert.equal(sc.leakTracking, "active", `Expected active leak tracking on ${sc.id}`);
      assert.equal(sc.leakCount, 0, `Scene ${sc.id} leaked ${sc.leakCount} scope(s): ${JSON.stringify(sc.leaks)}`);
    }

    // 2. VirtualList MillionRows: compressed scrolling at 1,000,000 rows (28,000,000px)
    await page.goto(`${baseUrl}?canvas=1&stage=virtual-list&scene=MillionRows&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    const millionList = page.locator("[data-embra-list]");
    await millionList.waitFor({ state: "visible" });
    await page.waitForFunction(
      () => document.querySelector("[data-embra-list]")?.getAttribute("data-compressed") === "true",
    );
    assert.equal(await millionList.getAttribute("data-compressed"), "true");

    // Verify only visible + overscan DOM rows are rendered (not 1,000,000!)
    await page.locator("[data-embra-list-row]").first().waitFor({ state: "visible" });
    const initialDomRows = await page.locator("[data-embra-list-row]").count();
    assert(initialDomRows > 5 && initialDomRows < 35, `Expected ~20 pooled DOM rows, got ${initialDomRows}`);

    // Wheel scrolls smoothly in exact logical pixels even under 28x compression
    const listBox = await millionList.boundingBox();
    assert(listBox, "Missing list bounding box");
    await page.mouse.move(listBox.x + 80, listBox.y + 80);
    await page.mouse.wheel(0, 140);
    await page.waitForFunction(() => document.querySelector("[data-million-readout]")?.textContent?.includes("y=140"));

    // Jump directly to Row #999,999
    await page.getByRole("button", { name: "Row 999,999" }).click();
    const lastRow = page.locator('[data-index="999999"]');
    await lastRow.waitFor({ state: "visible" });
    assert(await lastRow.textContent().then((t) => t?.includes("999,999")));
    const endDomRows = await page.locator("[data-embra-list-row]").count();
    assert(endDomRows < 35, `Expected pooled DOM rows < 35 at bottom, got ${endDomRows}`);

    // 3. VirtualTree: filter auto-expands collapsed folders + twistie toggle + Sidebar multi-template scene
    await page.goto(`${baseUrl}?canvas=1&stage=virtual-tree&scene=Playground&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    await page.locator('[role="tree"]').waitFor({ state: "visible" });
    await page.locator('[role="treeitem"]').first().waitFor({ state: "visible" });
    const filterInput = page.getByRole("searchbox", { name: "Filter files" });
    await filterInput.fill("component-10");
    await page.waitForFunction(() => {
      const text = document.querySelector('[role="tree"]')?.textContent ?? "";
      return text.includes("component-10.view.ts") && !text.includes("package.json");
    });
    const filteredText = await page.locator('[role="tree"]').textContent();
    assert(filteredText?.includes("component-10.view.ts"), "Expected matching file visible");
    assert(!filteredText?.includes("package.json"), "Expected non-matching sibling hidden");

    // Searching "src" shows src as non-collapsible since its children are filtered out
    await filterInput.fill("src");
    await page.waitForFunction(
      () => document.querySelector('[role="treeitem"][data-index="1"]')?.textContent === "src",
    );
    const filteredSrc = page.locator('[role="treeitem"][data-index="1"]');
    assert.equal(await filteredSrc.getAttribute("data-collapsible"), "false");
    assert.equal(await filteredSrc.getAttribute("aria-expanded"), null);
    await filterInput.fill("");

    // Click twistie to collapse first root package
    const firstRow = page.locator('[role="treeitem"][data-index="0"]');
    assert.equal(await firstRow.getAttribute("aria-expanded"), "true");
    await firstRow.locator("[data-embra-tree-twistie]").click();
    assert.equal(await firstRow.getAttribute("aria-expanded"), "false");

    // 3b. VirtualTree Sidebar: 3 heterogeneous templates + single Tab stop + Enter activation
    await page.goto(`${baseUrl}?canvas=1&stage=virtual-tree&scene=Sidebar&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    await page.locator('[data-sidebar-kind="folder"]').first().waitFor({ state: "visible" });
    assert((await page.locator('[data-sidebar-kind="stage"]').count()) >= 1, "Expected stage template rows");
    assert((await page.locator('[data-sidebar-kind="scene"]').count()) >= 1, "Expected scene template rows");
    // Clicking a stage row keeps DOM focus on [role="tree"] so ArrowDown + Enter works cleanly
    await page.locator('[data-sidebar-kind="stage"]').first().click();
    const focusedRole = await page.evaluate(() => document.activeElement?.getAttribute("role"));
    assert.equal(focusedRole, "tree", "Expected DOM focus to stay on role=tree");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    assert.equal(await page.locator("[data-sidebar-active]").textContent(), "Active: scene:VirtualList/Playground");

    // 4. ScrollArea: native scroll + overflow edge attributes + overlay scrollbar thumb drag
    await page.goto(`${baseUrl}?canvas=1&stage=scroll-area&scene=Playground&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    const sa = page.locator("[data-embra-scroll-area]");
    await sa.waitFor({ state: "visible" });
    assert.equal(await sa.getAttribute("data-overflow-top"), "false");
    await page.getByRole("button", { name: "Jump" }).click();
    await page.waitForFunction(
      () => document.querySelector("[data-embra-scroll-area]")?.getAttribute("data-overflow-top") === "true",
    );
    assert.equal(await sa.getAttribute("data-overflow-top"), "true");

    // 5. Tooltip: Top Layer :popover-open, warm HoverGroup, and interactive SafeTriangle hover card
    await page.goto(`${baseUrl}?canvas=1&stage=tooltip&scene=Overview&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    const topBtn = page.locator('[data-tip-trigger="top"]');
    await topBtn.waitFor({ state: "visible" });
    await topBtn.hover();
    const openTip = page.locator(".embra-tooltip:popover-open");
    await openTip.waitFor({ state: "visible" });
    assert(await openTip.textContent().then((t) => t?.includes("Placed above trigger")));
    const describedBy = await topBtn.getAttribute("aria-describedby");
    assert(describedBy && describedBy.startsWith("embra-tooltip-"));

    // Move to sibling trigger in same warm group -> switches immediately
    await page.locator('[data-tip-trigger="right"]').hover();
    await page.waitForFunction(() =>
      document.querySelector(".embra-tooltip:popover-open")?.textContent?.includes("Placed right"),
    );

    // Escape dismisses tooltip
    await page.keyboard.press("Escape");
    await openTip.waitFor({ state: "hidden" });

    // Interactive hover card with SafeTriangle
    const interactiveTrigger = page.locator("[data-interactive-trigger]");
    await interactiveTrigger.hover();
    const interactiveCard = page.locator(".embra-tooltip:popover-open");
    await interactiveCard.waitFor({ state: "visible" });
    const actionBtn = interactiveCard.locator("[data-hover-action]");
    await actionBtn.click();
    assert.equal(await page.locator("[data-hover-clicks]").textContent(), "1");

    // 5b. Tooltip EdgeCollision: VS Code style viewport edge shift + flip + arrow alignment
    await page.goto(`${baseUrl}?canvas=1&stage=tooltip&scene=Edges&g.theme=dark`, {
      waitUntil: "domcontentloaded",
    });
    const moreBtn = page.locator('[data-edge-trigger="top-right-more"]');
    await moreBtn.waitFor({ state: "visible" });
    await moreBtn.focus();
    const moreTip = page.locator('.embra-tooltip:popover-open[data-side="bottom"]');
    await moreTip.waitFor({ state: "visible" });
    const moreBtnBox = await moreBtn.boundingBox();
    const moreTipBox = await moreTip.boundingBox();
    const moreArrowBox = await moreTip.locator("[data-embra-tooltip-arrow]").boundingBox();
    assert(moreBtnBox && moreTipBox && moreArrowBox, "Missing top-right tooltip boxes");
    assert(moreTipBox.x + moreTipBox.width <= 1280 - 4, "Top-right tooltip overflowed right viewport edge");
    assert(
      moreTipBox.x + moreTipBox.width / 2 < moreBtnBox.x + moreBtnBox.width / 2,
      "Top-right tooltip did not shift left from edge",
    );
    const arrowCenterX = moreArrowBox.x + moreArrowBox.width / 2;
    const btnCenterX = moreBtnBox.x + moreBtnBox.width / 2;
    assert(
      Math.abs(arrowCenterX - btnCenterX) <= 3,
      `Expected arrow center (${arrowCenterX}) near trigger center (${btnCenterX})`,
    );

    const bottomRightBtn = page.locator('[data-edge-trigger="bottom-right-flip"]');
    await bottomRightBtn.focus();
    const flippedTip = page.locator('.embra-tooltip:popover-open[data-side="top"][data-flipped="true"]');
    await flippedTip.waitFor({ state: "visible" });
    const flippedTipBox = await flippedTip.boundingBox();
    assert(
      flippedTipBox && flippedTipBox.x + flippedTipBox.width <= 1280 - 4,
      "Bottom-right flipped tooltip overflowed",
    );

    // 6. Popover: real Top Layer escapes overflow:hidden container + focusTrap + Escape
    await page.goto(`${baseUrl}?canvas=1&stage=overlay&scene=Playground&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    const popTrigger = page.locator("[data-popover-trigger]");
    await popTrigger.waitFor({ state: "visible" });
    await popTrigger.click();
    const popSurface = page.locator(".embra-overlay:popover-open");
    await popSurface.waitFor({ state: "visible" });
    const popBox = await popSurface.boundingBox();
    assert(popBox && popBox.height > 64, "Expected popover taller than clipped 64px parent");
    await page.keyboard.press("Escape");
    await popSurface.waitFor({ state: "hidden" });

    // 7. SplitView: drag vertical sash resizes sidebar pane
    await page.goto(`${baseUrl}?canvas=1&stage=split-view&scene=Overview&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    const outerSash = page
      .locator('[data-embra-split-view][data-orientation="horizontal"] > [data-embra-sash]')
      .first();
    await outerSash.waitFor({ state: "visible" });
    const initialSizes = await page.locator("[data-split-sizes]").textContent();
    const sashBox = await outerSash.boundingBox();
    assert(sashBox, "Missing sash box");
    await page.mouse.move(sashBox.x + sashBox.width / 2, sashBox.y + 40);
    await page.mouse.down();
    await page.mouse.move(sashBox.x + sashBox.width / 2 + 60, sashBox.y + 40);
    await page.mouse.up();
    const resizedSizes = await page.locator("[data-split-sizes]").textContent();
    assert.notEqual(resizedSizes, initialSizes, "Expected SplitView sash drag to change pane sizes");

    // 8. Resizable: diagonal corner drag changes BOTH width and height simultaneously
    await page.goto(`${baseUrl}?canvas=1&stage=resizable&scene=Playground&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    const readout = page.locator("[data-resizable-readout]");
    await readout.waitFor({ state: "visible" });
    assert.equal(await readout.textContent(), "280×180");
    const seCorner = page.locator('[aria-label="Resize bottom edge"] [data-embra-sash-corner="end"]');
    const cornerBox = await seCorner.boundingBox();
    assert(cornerBox, "Missing SE corner box");
    await page.mouse.move(cornerBox.x + cornerBox.width / 2, cornerBox.y + cornerBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(cornerBox.x + cornerBox.width / 2 + 40, cornerBox.y + cornerBox.height / 2 + 30);
    await page.mouse.up();
    assert.equal(await readout.textContent(), "320×210");

    // 9. Controls: native <dialog class="embra-dialog">, .embra-switch, and dark-island Top Layer inheritance
    await page.goto(`${baseUrl}?canvas=1&stage=controls&scene=Overview&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    const demoSwitch = page.locator("[data-demo-switch]");
    await demoSwitch.waitFor({ state: "visible" });
    assert.equal(await demoSwitch.isChecked(), false);
    await demoSwitch.click();
    assert.equal(await demoSwitch.isChecked(), true);

    await page.locator("[data-open-dialog]").click();
    const demoDialog = page.locator("dialog[data-demo-dialog][open]");
    await demoDialog.waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await demoDialog.waitFor({ state: "hidden" });

    await page.goto(`${baseUrl}?canvas=1&stage=controls&scene=SubtreeThemes&g.theme=light`, {
      waitUntil: "domcontentloaded",
    });
    const darkTrigger = page.locator("[data-dark-island-trigger]");
    await darkTrigger.waitFor({ state: "visible" });
    await darkTrigger.click();
    const darkPop = page.locator(".embra-overlay:popover-open");
    await darkPop.waitFor({ state: "visible" });
    const darkPopStyle = await darkPop.evaluate((el) => ({
      inDarkIsland: Boolean(el.closest('[data-theme="dark"]')),
      bg: getComputedStyle(el).backgroundColor,
    }));
    assert.equal(darkPopStyle.inDarkIsland, true, "Expected dark-island Popover mounted inside [data-theme=dark]");
    assert.equal(
      darkPopStyle.bg,
      "rgb(36, 36, 36)",
      `Expected dark surface-elevated (#242424), got ${darkPopStyle.bg}`,
    );
  } finally {
    await context.close();
  }
}

async function runProdSuite(browser: Browser, baseUrl: string): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  try {
    // Verify unstyled mode injects ZERO stylesheets while VirtualList still works 100% functionally
    await page.goto(`${baseUrl}?canvas=1&stage=virtual-list&scene=MillionRows&g.theme=unstyled`, {
      waitUntil: "domcontentloaded",
    });
    await page.locator("[data-embra-list]").waitFor({ state: "visible" });
    await page.locator("[data-embra-list-row]").first().waitFor({ state: "visible" });
    const unstyled = await page.evaluate(() => ({
      styles: document.querySelectorAll("style").length,
      links: document.querySelectorAll('link[rel="stylesheet"]').length,
      rows: document.querySelectorAll("[data-embra-list-row]").length,
    }));
    assert.equal(unstyled.styles, 0);
    assert.equal(unstyled.links, 0);
    assert(unstyled.rows > 5, "Expected VirtualList functional with zero CSS");

    // Styled dark mode loads stylesheet
    await page.goto(`${baseUrl}?canvas=1&stage=virtual-list&scene=MillionRows&g.theme=dark`, {
      waitUntil: "domcontentloaded",
    });
    await page.locator("[data-embra-list]").waitFor({ state: "visible" });
    const darkLinks = await page.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]').length);
    assert(darkLinks >= 1, "Expected dark mode to load @embra/ui/styles.css");
  } finally {
    await context.close();
  }
}

async function main(): Promise<void> {
  const browser = await launchBrowser();
  process.env.NODE_ENV = "development";
  const devServer = await createServer({
    root: stageRoot,
    mode: "development",
    logLevel: "silent",
    server: { port: 0, strictPort: false },
  });

  try {
    await devServer.listen();
    const devBase = devServer.resolvedUrls?.local[0];
    assert(devBase, "Missing dev server URL");
    await runDevSuite(browser, devBase);
    await devServer.close();

    process.env.NODE_ENV = "production";
    await build({ root: stageRoot, mode: "production", logLevel: "silent" });
    const previewServer = await preview({
      root: stageRoot,
      mode: "production",
      logLevel: "silent",
      preview: { port: 0, strictPort: false },
    });
    try {
      const prodBase = previewServer.resolvedUrls?.local[0];
      assert(prodBase, "Missing preview server URL");
      await runProdSuite(browser, prodBase);
    } finally {
      await previewServer.close();
    }

    console.log(
      "Browser verification passed (Stage ?check=1 zero leaks + interactive real-browser + prod CSS isolation).",
    );
  } finally {
    await browser.close();
  }
}

await main();
