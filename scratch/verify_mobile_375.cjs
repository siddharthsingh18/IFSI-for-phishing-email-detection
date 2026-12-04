const path = require('path');
const puppeteer = require(path.resolve(__dirname, '../frontend/node_modules/puppeteer-core'));
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    // 375px mobile viewport (iPhone SE / standard 375px mobile breakpoint)
    await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    console.log('Navigating to http://localhost:5173/dashboard at 375px...');
    await page.goto('http://localhost:5173/dashboard', { waitUntil: 'networkidle0', timeout: 15000 });

    // Wait 1 second for any initial animations/fetches
    await new Promise(r => setTimeout(r, 1500));

    // 1. Check page horizontal overflow at 375px
    const pageMetrics = await page.evaluate(() => {
      return {
        docScrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        windowInnerWidth: window.innerWidth,
      };
    });
    console.log('Page scroll width metrics at 375px:', pageMetrics);

    // 2. Check filters collapse into dropdown trigger at 375px
    const filterMetrics = await page.evaluate(() => {
      const mobileTrigger = document.querySelector('#mobile-filters-trigger');
      const desktopMethodSelect = document.querySelector('#desktop-filter-method');
      const isMobileTriggerVisible = mobileTrigger && window.getComputedStyle(mobileTrigger).display !== 'none';
      const isDesktopSelectVisible = desktopMethodSelect && window.getComputedStyle(desktopMethodSelect.closest('.hidden.sm\\:flex') || desktopMethodSelect).display !== 'none';
      return {
        isMobileTriggerVisible,
        isDesktopSelectVisible,
        mobileTriggerText: mobileTrigger ? mobileTrigger.textContent.trim() : null,
      };
    });
    console.log('Filter mobile collapse check:', filterMetrics);

    // Test clicking the mobile filter dropdown trigger
    await page.click('#mobile-filters-trigger');
    await new Promise(r => setTimeout(r, 400));

    const dropdownOpenMetrics = await page.evaluate(() => {
      const dropdown = document.querySelector('#mobile-filters-dropdown');
      const methodSelect = document.querySelector('#mobile-filter-method');
      return {
        isDropdownVisible: dropdown && window.getComputedStyle(dropdown).display !== 'none',
        hasMethodSelect: Boolean(methodSelect),
      };
    });
    console.log('Filter dropdown open check:', dropdownOpenMetrics);

    // 3. Check Heatmap stacks to single column at 375px
    const heatmapMetrics = await page.evaluate(() => {
      const mobileHeatmap = document.querySelector('.block.sm\\:hidden .grid.grid-cols-1');
      const desktopHeatmap = document.querySelector('.hidden.sm\\:block');
      const isMobileHeatmapVisible = mobileHeatmap && window.getComputedStyle(mobileHeatmap).display !== 'none';
      const isDesktopHeatmapHidden = desktopHeatmap && window.getComputedStyle(desktopHeatmap).display === 'none';
      const cellCards = mobileHeatmap ? mobileHeatmap.querySelectorAll('.rounded-xl.p-3\\.5.border').length : 0;
      return {
        isMobileHeatmapVisible,
        isDesktopHeatmapHidden,
        cellCardsCount: cellCards,
      };
    });
    console.log('Heatmap single-column stack check:', heatmapMetrics);

    // 4. Check Charts scroll horizontally rather than compress illegibly at 375px
    const chartsMetrics = await page.evaluate(() => {
      const scrollContainers = Array.from(document.querySelectorAll('.overflow-x-auto')).filter(el => {
        return el.querySelector('.min-w-\\[560px\\], .min-w-\\[680px\\]');
      });
      return scrollContainers.map(el => {
        const inner = el.firstElementChild;
        return {
          clientWidth: el.clientWidth,
          scrollWidth: el.scrollWidth,
          innerMinW: inner ? window.getComputedStyle(inner).minWidth : null,
          canScrollHorizontally: el.scrollWidth > el.clientWidth,
        };
      });
    });
    console.log('Charts horizontal scroll check:', chartsMetrics);

    // Save screenshot
    await page.screenshot({ path: '/tmp/dashboard_375px.png', fullPage: false });
    console.log('Screenshot saved to /tmp/dashboard_375px.png');

  } finally {
    await browser.close();
  }
})();
