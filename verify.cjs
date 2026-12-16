const { webkit } = require("playwright"),
  assert = require("node:assert/strict"),
  path = require("node:path");
(async () => {
  const browser = await webkit.launch();
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({
        viewport: { width, height: 844 },
        isMobile: width < 600,
        hasTouch: true,
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(4000);
      const address =
        process.argv[2] || "file://" + path.join(__dirname, "index.html");
      await page.route("**/*", (route) => {
        if (
          !route
            .request()
            .url()
            .startsWith(address.slice(0, address.lastIndexOf("/") + 1))
        ) {
          errors.push("Unexpected request");
          return route.abort();
        }
        return route.continue();
      });
      await page.goto(address);
      assert.deepEqual(errors, []);
      assert.equal(await page.locator("#list button").count(), 14);
      assert.equal(await page.locator('[href^="tel:"]').count(), 0);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        true,
      );
      await page.locator("#practiceJump").click();
      await page.locator("#myLine").fill("Thanks for your time.");
      await page.locator("#tryLine").click();
      assert.match(
        await page.locator("#practiceTip").innerText(),
        /Clean exit/,
      );
      await page.locator("#liveBtn").click();
      await page.locator("#privateNotes summary").click();
      await page.locator("#notes").fill("Sample note");
      await page.locator("#actions button").first().click();
      await page.reload();
      assert.equal(await page.locator("#notes").inputValue(), "Sample note");
      assert.match(await page.locator("#stats").innerText(), /1 call/);
      await page.locator("#next").click();
      await page.locator("#actions button").last().click();
      assert.ok(await page.locator("#timer").isDisabled());
      assert.deepEqual(errors, []);
      console.log(width, "passed");
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 600));
  process.exitCode = 1;
});
