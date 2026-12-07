/* Run against the production build with Playwright installed in the test environment. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function run() {
  const browser = await chromium.launch({headless: true, ...(process.env.CHROMIUM_PATH && {executablePath: process.env.CHROMIUM_PATH})});
  const out = path.resolve(process.env.CAPTURE_DIR || 'household-evidence');
  await fs.mkdir(out, {recursive: true});
  try {
    const context = await browser.newContext({viewport: {width: 1220, height: 880}, deviceScaleFactor: 1});
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const productErrors = [];
    page.on('pageerror', e => productErrors.push(String(e)));
    const bills = ['Aluguel', 'Água', 'Energia', 'Medicamentos', 'Transporte'];
    const open = name => page.getByRole('button', {name, exact: false});
    const snap = name => page.screenshot({path: path.join(out, name + '.png'), animations:'disabled'});
    await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4173/', {waitUntil:'networkidle'});
    await page.getByRole('button',{name:/Beneficiário/}).click();
    await page.getByRole('textbox',{name:'Seu apelido'}).fill('Lia');
    await open('Cadastrar beneficiário').click();
    await page.locator('input[name="circle"]').fill('Círculo da Lia');
    while (await page.locator('input[name="bill"]').count() < bills.length) await open('Adicionar conta').click();
    for (let i = 0; i < bills.length; ++i) await page.locator('input[name="bill"]').nth(i).fill(bills[i]);
    await open('Abrir votação').click();
    await page.getByRole('heading',{name:'Ranking da votação'}).waitFor();
    const ranked = page.getByRole('list',{name:'Contas por créditos recebidos'}).getByRole('listitem');
    assert.equal(await ranked.count(), bills.length);
    await page.evaluate(() => scrollTo(0, 0));
    await snap('owner');
    await open('Jogar como doador').click();
    await page.getByRole('textbox',{name:'Seu apelido'}).fill('Malu');
    await open('Cadastrar doador').click();
    await page.locator('input[name="pledge"]').fill('36');
    await open('Reservar créditos').click();
    await page.getByRole('heading',{name:'Qual conta priorizar?'}).waitFor();
    assert.equal(await page.getByRole('radio').count(), bills.length);
    await page.getByRole('radio',{name:'Medicamentos',exact:true}).check();
    await page.getByRole('heading',{name:'Qual conta priorizar?'}).scrollIntoViewIfNeeded();
    await snap('ballot');
    await open('Confirmar voto').click();
    await page.getByRole('heading',{name:'Voto registrado!'}).waitFor({timeout:120000});
    assert.match(await ranked.first().innerText(), /Medicamentos/);
    assert.match(await ranked.first().innerText(), /36/);
    await snap('receipt');
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('heading',{name:'Voto registrado!'}).waitFor();
    assert.equal(await page.getByRole('button',{name:/Confirmar voto/}).count(),0);
    await page.getByRole('button',{name:'Beneficiário',exact:true}).click();
    await open('Encerrar votação').click();
    await open('Sim, encerrar').click();
    await page.getByRole('heading',{name:'Ranking final'}).waitFor();
    assert.match(await ranked.first().innerText(), /Medicamentos/);
    await snap('closed');
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow on mobile');
    await snap('mobile');
    assert.deepEqual(productErrors,[]);
    console.log('Verified five bills, a Groth16 vote for the fourth bill, ranking, saved receipt, repeat prevention, closure and mobile layout.');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
