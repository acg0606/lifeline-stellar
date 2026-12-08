/* Run against the production build with Playwright installed in the test environment.
   The site is trilingual and opens in English by default, so the default run drives
   the English labels. QA_LANG=pt-BR re-runs the same flow against the Portuguese UI
   (via ?lang=pt-BR), keeping coverage of the original language path. Bill names are
   family data typed by the script, never translated, so they stay the same in both
   languages. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

// Interface labels, mirroring app/game/i18n.js. Keep in sync with the STRINGS tables.
const LABELS = {
  en: {
    roleOwner: /Beneficiary/,
    roleOwnerExact: 'Beneficiary',
    alias: 'Your nickname',
    registerOwner: 'Register beneficiary',
    addBill: 'Add a bill',
    openVote: 'Open voting',
    rankingOpen: 'Voting ranking',
    rankingAria: 'Bills by credits received',
    playAsDonor: 'Play as supporter',
    registerDonor: 'Register supporter',
    reserveBtn: 'Reserve credits',
    voteTitle: 'Which bill comes first?',
    confirmVote: 'Confirm vote',
    voteRecorded: 'Vote recorded!',
    closeVote: 'Close voting',
    yesClose: 'Yes, close it',
    rankingFinal: 'Final ranking',
  },
  'pt-BR': {
    roleOwner: /Beneficiário/,
    roleOwnerExact: 'Beneficiário',
    alias: 'Seu apelido',
    registerOwner: 'Cadastrar beneficiário',
    addBill: 'Adicionar conta',
    openVote: 'Abrir votação',
    rankingOpen: 'Ranking da votação',
    rankingAria: 'Contas por créditos recebidos',
    playAsDonor: 'Jogar como doador',
    registerDonor: 'Cadastrar doador',
    reserveBtn: 'Reservar créditos',
    voteTitle: 'Qual conta priorizar?',
    confirmVote: 'Confirmar voto',
    voteRecorded: 'Voto registrado!',
    closeVote: 'Encerrar votação',
    yesClose: 'Sim, encerrar',
    rankingFinal: 'Ranking final',
  },
};

async function run() {
  const lang = process.env.QA_LANG || 'en';
  const L = LABELS[lang];
  assert.ok(L, `Unsupported QA_LANG: ${lang} (expected en or pt-BR)`);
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
    const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4173/');
    base.searchParams.set('lang', lang);
    await page.goto(base.toString(), {waitUntil:'networkidle'});
    await page.getByRole('button',{name:L.roleOwner}).click();
    await page.getByRole('textbox',{name:L.alias}).fill('Lia');
    await open(L.registerOwner).click();
    await page.locator('input[name="circle"]').fill('Círculo da Lia');
    while (await page.locator('input[name="bill"]').count() < bills.length) await open(L.addBill).click();
    for (let i = 0; i < bills.length; ++i) await page.locator('input[name="bill"]').nth(i).fill(bills[i]);
    await open(L.openVote).click();
    await page.getByRole('heading',{name:L.rankingOpen}).waitFor();
    const ranked = page.getByRole('list',{name:L.rankingAria}).getByRole('listitem');
    assert.equal(await ranked.count(), bills.length);
    await page.evaluate(() => scrollTo(0, 0));
    await snap('owner');
    await open(L.playAsDonor).click();
    await page.getByRole('textbox',{name:L.alias}).fill('Malu');
    await open(L.registerDonor).click();
    await page.locator('input[name="pledge"]').fill('36');
    await open(L.reserveBtn).click();
    await page.getByRole('heading',{name:L.voteTitle}).waitFor();
    assert.equal(await page.getByRole('radio').count(), bills.length);
    await page.getByRole('radio',{name:'Medicamentos',exact:true}).check();
    await page.getByRole('heading',{name:L.voteTitle}).scrollIntoViewIfNeeded();
    await snap('ballot');
    await open(L.confirmVote).click();
    await page.getByRole('heading',{name:L.voteRecorded}).waitFor({timeout:120000});
    assert.match(await ranked.first().innerText(), /Medicamentos/);
    assert.match(await ranked.first().innerText(), /36/);
    await snap('receipt');
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('heading',{name:L.voteRecorded}).waitFor();
    assert.equal(await page.getByRole('button',{name:L.confirmVote}).count(),0);
    await page.getByRole('button',{name:L.roleOwnerExact,exact:true}).click();
    await open(L.closeVote).click();
    await open(L.yesClose).click();
    await page.getByRole('heading',{name:L.rankingFinal}).waitFor();
    assert.match(await ranked.first().innerText(), /Medicamentos/);
    await snap('closed');
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow on mobile');
    await snap('mobile');
    assert.deepEqual(productErrors,[]);
    console.log(`[${lang}] Verified five bills, a Groth16 vote for the fourth bill, ranking, saved receipt, repeat prevention, closure and mobile layout.`);
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
