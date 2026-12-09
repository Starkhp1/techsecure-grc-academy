// npm run readme:midia — gera as imagens do README a partir do site público (dados de referência da simulação):
// capturas das telas em docs/img e o GIF do tour rápido. Também atualiza no README da raiz o bloco do link público,
// lido de site.config.json (siteUrl). Precisa do Playwright e do Chromium (TECHSECURE_PLAYWRIGHT e TECHSECURE_CHROMIUM).
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPublic } from './build-public.mjs';
import { createStaticServer } from './serve-static.mjs';
import { decodePng, encodeGif, quantize, resize } from './gif-encoder.mjs';

const appRoot = fileURLToPath(new URL('../', import.meta.url));
const imageDir = join(appRoot, 'docs', 'img');
export const readmeScreens = [
  ['dashboard', 'dashboard', 'Dashboard geral'],
  ['matriz-de-riscos', 'matriz', 'Projeto 1 · Matriz de riscos 5×5'],
  ['politica', 'policy', 'Projeto 2 · Política de Segurança da Informação'],
  ['auditoria-soa', 'audit?view=soa', 'Projeto 3 · Declaração de Aplicabilidade (SoA)'],
  ['nist', 'nist', 'Projeto 4 · Avaliação NIST CSF 2.0'],
  ['portfolio-rastreabilidade', 'portfolio', 'Meu Portfólio GRC · rastreabilidade em diagrama', '.portfolio-diagram'],
];

// Bloco do README entre marcadores, com o endereço público configurado.
const markers = ['<!-- site-publico:inicio -->', '<!-- site-publico:fim -->'];
export function siteLinkBlock(siteUrl) {
  return siteUrl
    ? `**Site público:** [${siteUrl}](${siteUrl})`
    : '**Site público:** o endereço será informado aqui depois da publicação. Enquanto isso, rode o projeto no computador (instruções abaixo) e abra o Modo Demonstração.';
}
export function updateReadmeLink(readmeFile, siteUrl) {
  if (!existsSync(readmeFile)) return false;
  const text = readFileSync(readmeFile, 'utf8');
  const [start, end] = markers.map(marker => text.indexOf(marker));
  if (start < 0 || end < start) return false;
  const next = `${text.slice(0, start + markers[0].length)}\n${siteLinkBlock(siteUrl)}\n${text.slice(end)}`;
  if (next === text) return false;
  writeFileSync(readmeFile, next);
  return true;
}

// Tema claro, painéis 'Sobre este projeto' já vistos e sem contorno de foco: a captura mostra o conteúdo da tela.
async function prepare(context) {
  await context.addInitScript(() => {
    localStorage.setItem('techsecure-theme', 'light');
    localStorage.setItem('techsecure-sobre-projeto-v1', JSON.stringify(['matriz', 'policy', 'audit', 'nist']));
  });
  return context;
}

async function capture() {
  const playwright = process.env.TECHSECURE_PLAYWRIGHT;
  const executablePath = process.env.TECHSECURE_CHROMIUM;
  if (!playwright || !executablePath) throw new Error('Defina TECHSECURE_PLAYWRIGHT e TECHSECURE_CHROMIUM para gerar as imagens.');
  const { chromium } = await import(pathToFileURL(playwright));
  const site = mkdtempSync(join(tmpdir(), 'techsecure-readme-'));
  const browser = await chromium.launch({ executablePath, headless: true });
  const preview = createStaticServer({ root: site, basePath: '/' });
  try {
    await buildPublic({ outDir: site, ogImage: 'fallback' });
    const url = await preview.start();
    mkdirSync(imageDir, { recursive: true });
    const context = await prepare(await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'pt-BR', colorScheme: 'light', reducedMotion: 'reduce' }));
    const page = await context.newPage();
    for (const [name, route, , focus] of readmeScreens) {
      await page.goto(`${url}#/${route}`);
      await page.locator('#app h1').first().waitFor();
      if (focus) await page.locator(focus).evaluate(node => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - 16));
      await page.evaluate(() => document.activeElement?.blur());
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(imageDir, `${name}.png`) });
      console.log(`docs/img/${name}.png`);
    }
    // GIF do tour rápido: um quadro por passo, 3 segundos cada.
    const tour = await prepare(await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR', colorScheme: 'light', reducedMotion: 'reduce' }));
    const tourPage = await tour.newPage();
    await tourPage.goto(`${url}#/portfolio`);
    await tourPage.locator('[data-action="tour-start"]').click();
    const dialog = tourPage.getByRole('dialog', { name: /.+/, includeHidden: false });
    await dialog.locator('[data-tour-choice="quick"]').click();
    const frames = [];
    for (let step = 0; step < 14; step++) {
      await tourPage.waitForTimeout(700);
      frames.push(quantize(resize(decodePng(await tourPage.screenshot()), 960)));
      const next = dialog.locator('[data-tour-control="next"]');
      if (!(await next.count()) || !(await next.isEnabled()) || /conclu|finaliz/i.test(await next.innerText())) break;
      await next.click();
    }
    const gif = encodeGif(frames, 300);
    writeFileSync(join(imageDir, 'tour-rapido.gif'), gif);
    console.log(`docs/img/tour-rapido.gif (${frames.length} quadros, ${(gif.length / 1024).toFixed(0)} KB)`);
    // Conferência: o navegador decodifica o GIF e o primeiro quadro precisa coincidir com o quadro de origem.
    const check = await tourPage.evaluate(async ({ data, width, height }) => {
      const image = new Image();
      image.src = `data:image/gif;base64,${data}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return { width: image.naturalWidth, height: image.naturalHeight, pixels: Array.from(context.getImageData(0, 0, width, height).data) };
    }, { data: gif.toString('base64'), width: frames[0].width, height: frames[0].height });
    let differences = 0;
    for (let index = 0; index < frames[0].indexes.length; index++) {
      const [r, g, b] = frames[0].palette[frames[0].indexes[index]];
      if (Math.abs(r - check.pixels[index * 4]) + Math.abs(g - check.pixels[index * 4 + 1]) + Math.abs(b - check.pixels[index * 4 + 2]) > 6) differences++;
    }
    if (check.width !== frames[0].width || differences > frames[0].indexes.length * 0.001) {
      throw new Error(`O GIF não confere com o quadro de origem (${differences} pixels diferentes).`);
    }
  } finally {
    await preview.close?.();
    await browser.close();
    rmSync(site, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const config = JSON.parse(readFileSync(join(appRoot, 'site.config.json'), 'utf8'));
    const changed = updateReadmeLink(join(appRoot, '..', 'README.md'), config.siteUrl ?? '');
    console.log(changed ? 'README: link do site público atualizado.' : 'README: link do site público sem mudança.');
    if (!process.argv.includes('--so-link')) await capture();
  } catch (error) {
    console.error('Falha ao gerar as imagens do README: ' + error.message);
    process.exitCode = 1;
  }
}
