let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const fs = require('fs'), path = require('path');
(async () => {
  const dir = __dirname;
  const only = process.argv.slice(2);
  const files = fs.readdirSync(dir + '/html').filter(f => f.endsWith('.html') && (!only.length || only.some(o => f.includes(o))));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  for (const f of files) {
    const page = await ctx.newPage();
    await page.goto('file://' + path.join(dir, 'html', f));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(dir, 'out', f.replace('.html', '.png')) });
    await page.close();
    console.log('ok', f);
  }
  await browser.close();
})();
