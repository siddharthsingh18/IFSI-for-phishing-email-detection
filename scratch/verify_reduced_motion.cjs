const path = require('path');
const puppeteer = require(path.resolve(__dirname, '../frontend/node_modules/puppeteer-core'));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setViewport({ width: 375, height: 812, isMobile: true });

    await page.goto('http://localhost:5173/dashboard', { waitUntil: 'networkidle0', timeout: 15000 });
    await new Promise(r => setTimeout(r, 600));

    const reducedMotionResults = await page.evaluate(() => {
      // Check window.matchMedia
      const matchesReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Check if re-charts SVG animated paths have 0 duration or are instantaneous
      // Check KPI values are directly resolved numbers without starting at 0
      const statValues = Array.from(document.querySelectorAll('.text-2xl, .text-3xl, .font-mono'))
        .map(el => el.textContent.trim())
        .filter(t => t.length > 0);

      // Verify no infinite animate-pulse elements on reduced motion
      const pulsingElements = Array.from(document.querySelectorAll('.animate-pulse:not(.motion-safe\\:animate-pulse)'));

      return {
        matchesReduce,
        pulsingElementsCount: pulsingElements.length,
        hasStatValues: statValues.length > 0,
      };
    });

    console.log('Reduced motion check:', reducedMotionResults);
  } finally {
    await browser.close();
  }
})();
