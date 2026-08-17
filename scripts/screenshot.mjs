import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

/**
 * Captura pantallas del juego para revisarlo sin abrir el navegador a mano.
 * Uso:  npm run dev   (en otra terminal)
 *       npm run shot -- disclaimer,idle,spin,many
 */


const OUT = process.env.SHOT_DIR ?? 'screenshots';
const steps = process.argv[2] ?? 'disclaimer,idle,spin';

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });

const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

const want = new Set(steps.split(','));

if (want.has('disclaimer')) await page.screenshot({ path: `${OUT}/01-disclaimer.png` });

// Aceptar el aviso
const accept = page.locator('button', { hasText: /quiero jugar|let me play/i });
if (await accept.count()) {
  await accept.first().click();
  await page.waitForTimeout(900);
}

if (want.has('idle')) await page.screenshot({ path: `${OUT}/02-idle.png` });

if (want.has('spin')) {
  const spin = page.locator('button', { hasText: /^(GIRAR|SPIN)$/ });
  await spin.first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/03-spinning.png` });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/04-stopped.png` });
}

// Celebraciones (usa el previsualizador de desarrollo)
if (want.has('celebrations')) {
  await page.goto('http://localhost:5173/?dev=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  for (const tier of ['nice', 'big', 'mega', 'epic']) {
    await page.locator('button', { hasText: new RegExp(`^${tier}$`, 'i') }).first().click();
    await page.waitForTimeout(750);
    await page.screenshot({ path: `${OUT}/10-win-${tier}.png` });
    await page.locator('[role=presentation]').first().click({ position: { x: 20, y: 20 } });
    await page.waitForTimeout(400);
  }
}

// Gira hasta conseguir un premio y captura las lineas ganadoras
// Pantallas de bonus (previsualizador de desarrollo)
// Mesas secundarias (hacen falta niveles 3 y 5: se siembra una partida avanzada)
if (want.has('tables')) {
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('neon-fortune-save') ?? '{}');
    localStorage.setItem(
      'neon-fortune-save',
      JSON.stringify({ ...save, version: 1, level: 12, credits: 50000, seenDisclaimer: true }),
    );
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  await page.locator('header button', { hasText: '⌂' }).first().click();
  await page.waitForTimeout(400);
  await page.locator('button', { hasText: /ROULETTE|RULETA/i }).first().click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/40-roulette.png`, fullPage: true });

  // Poner fichas y girar
  await page.locator('button', { hasText: /^(Rojo|Red)$/ }).first().click();
  await page.evaluate(() => {
    const cells = [...document.querySelectorAll('button')].filter((b) => b.textContent === '17');
    cells[0]?.click();
  });
  await page.waitForTimeout(300);
  await page.locator('button', { hasText: /^(Girar|Spin)$/ }).first().click();
  await page.waitForTimeout(5200);
  await page.screenshot({ path: `${OUT}/41-roulette-result.png`, fullPage: true });

  await page.locator('button', { hasText: /^(Volver|Back)$/ }).first().click();
  await page.waitForTimeout(400);
  await page.locator('button', { hasText: /BLACKJACK/i }).first().click();
  await page.waitForTimeout(600);
  await page.locator('button', { hasText: /^(Repartir|Deal)$/ }).first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/42-blackjack.png`, fullPage: true });
  const standBtn = page.locator('button', { hasText: /^(Quedarse|Stand)$/ });
  if (await standBtn.count()) {
    await standBtn.first().click();
    await page.waitForTimeout(900);
  }
  await page.screenshot({ path: `${OUT}/43-blackjack-result.png`, fullPage: true });
}

// Pantallas de progresion
if (want.has('screens')) {
  // Estadisticas: se juegan unas cuantas tiradas antes para que haya datos
  const spin = page.locator('button', { hasText: /^(GIRAR|SPIN)$/ });
  for (let i = 0; i < 6; i++) {
    await spin.first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(1600);
  }
  await page.locator('header button', { hasText: /%/ }).first().click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/30-stats.png`, fullPage: true });
  await page.locator('button', { hasText: /^(Volver|Back)$/ }).first().click();
  await page.waitForTimeout(400);

  await page.locator('header button', { hasText: '◎' }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/31-missions.png` });
  await page.locator('button', { hasText: /^(LOGROS|ACHIEVEMENTS)$/i }).first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/32-achievements.png`, fullPage: true });
  await page.locator('button', { hasText: /^(Volver|Back)$/ }).first().click();
  await page.waitForTimeout(400);

  await page.locator('header button', { hasText: '☰' }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/33-paytable.png`, fullPage: true });
  await page.locator('button', { hasText: /^(Volver|Back)$/ }).first().click();
  await page.waitForTimeout(400);

  await page.locator('header button', { hasText: '⌂' }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/34-lobby.png`, fullPage: true });
}

if (want.has('bonus')) {
  await page.goto('http://localhost:5173/?dev=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  await page.locator('button', { hasText: /^gratis$/ }).first().click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/20-free-intro.png` });
  await page.locator('button', { hasText: /^(Empezar|Start)$/ }).first().click();
  await page.waitForTimeout(400);

  await page.locator('button', { hasText: /^cofres$/ }).first().click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/21-chests-closed.png` });
  // Abrir cofres hasta que aparezca el boton de cobrar
  for (let i = 0; i < 7; i++) {
    const chests = page.locator('button:has(svg):not(:has-text("MAX"))');
    await page.evaluate((n) => {
      const grid = document.querySelectorAll('.grid-cols-3 > button');
      if (grid[n] && !grid[n].disabled) grid[n].click();
    }, i);
    await page.waitForTimeout(320);
    const collect = page.locator('button', { hasText: /^(Cobrar|Collect)$/ });
    if (await collect.count()) break;
    void chests;
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/22-chests-won.png` });
  const collect = page.locator('button', { hasText: /^(Cobrar|Collect)$/ });
  if (await collect.count()) await collect.first().click();
  await page.waitForTimeout(300);

  await page.locator('button', { hasText: /^resumen$/ }).first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/23-free-outro.png` });
}

if (want.has('winshot')) {
  const spin = page.locator('button', { hasText: /^(GIRAR|SPIN)$/ });
  for (let i = 0; i < 40; i++) {
    await spin.first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(2600);
    const lines = await page.evaluate(
      () => document.querySelectorAll('svg polyline').length,
    );
    if (lines > 0) {
      await page.screenshot({ path: `${OUT}/06-win-lines.png` });
      console.log(`premio encontrado en la tirada ${i + 1} (${lines / 2} lineas dibujadas)`);
      break;
    }
  }
}

if (want.has('many')) {
  const spin = page.locator('button', { hasText: /^(GIRAR|SPIN)$/ });
  for (let i = 0; i < 14; i++) {
    if (await spin.count()) {
      await spin.first().click({ force: true }).catch(() => {});
    }
    await page.waitForTimeout(1700);
  }
  await page.screenshot({ path: `${OUT}/05-after-many.png` });
}

console.log('ERRORES DE CONSOLA:', errors.length ? '\n' + errors.join('\n') : 'ninguno');
await browser.close();
