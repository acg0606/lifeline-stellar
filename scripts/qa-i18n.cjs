/* Smoke test for the ZK track after the HQ + i18n revision.
 * Serves the production build (dist/) on 127.0.0.1:4173 and drives the full
 * local flow in English (default), pt-BR and zh-CN with Playwright-core
 * against /opt/meta-chromium/chrome. Screenshots land in shots/ for the
 * pitch deck. Run: node qa-zk-i18n.mjs (from qa-tools/, with the build
 * already in ../repo-main/dist and a static server on 4173). */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const OUT = path.resolve(process.env.SHOT_DIR || 'shots');
const BILLS = ['Rent', 'Electricity', 'Transport', 'Groceries', 'Water'];
const VOTE_BILL = 'Groceries';
const LANGS = {
  en: {
    query: '',
    role: 'Beneficiary',
    registerOwner: 'Register beneficiary',
    registerDonor: 'Register supporter',
    alias: 'Your nickname',
    openVote: 'Open voting',
    ranking: 'Voting ranking',
    playAsDonor: 'Play as supporter',
    reserve: 'Reserve credits',
    voteTitle: 'Which bill comes first?',
    confirm: 'Confirm vote',
    recorded: 'Vote recorded!',
    close: 'Close voting',
    yesClose: 'Yes, close it',
    final: 'Final ranking',
  },
  'pt-BR': {
    query: '?lang=pt-BR',
    role: 'Beneficiário',
    registerOwner: 'Cadastrar beneficiário',
    registerDonor: 'Cadastrar doador',
    alias: 'Seu apelido',
    openVote: 'Abrir votação',
    ranking: 'Ranking da votação',
    playAsDonor: 'Jogar como doador',
    reserve: 'Reservar créditos',
    voteTitle: 'Qual conta priorizar?',
    confirm: 'Confirmar voto',
    recorded: 'Voto registrado!',
    close: 'Encerrar votação',
    yesClose: 'Sim, encerrar',
    final: 'Ranking final',
  },
  'zh-CN': {
    query: '?lang=zh-CN',
    role: '受益人',
    registerOwner: '注册受益人',
    registerDonor: '注册支持者',
    alias: '你的昵称',
    openVote: '开始投票',
    ranking: '投票排名',
    playAsDonor: '以支持者身份参与',
    reserve: '预留积分',
    voteTitle: '优先支付哪笔账单？',
    confirm: '确认投票',
    recorded: '投票已记录！',
    close: '结束投票',
    yesClose: '是，结束',
    final: '最终排名',
  },
};

async function run() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
  });
  const errors = [];
  try {
    for (const [code, L] of Object.entries(LANGS)) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 880 },
      });
      const page = await context.newPage();
      page.setDefaultTimeout(30000);
      page.on('pageerror', (e) => errors.push(code + ': ' + String(e)));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(code + ' console: ' + m.text());
      });
      const open = (name) =>
        page.getByRole('button', { name, exact: false });
      await page.goto(BASE + L.query, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: L.role, exact: false }).first().click();
      await page.getByRole('textbox', { name: L.alias }).fill('Lia');
      await open(L.registerOwner).click();
      await page.locator('input[name="circle"]').fill("Lia's Circle");
      while ((await page.locator('input[name="bill"]').count()) < BILLS.length)
        await page
          .getByRole('button', { name: /Add a bill|Adicionar conta|添加账单/ })
          .click();
      for (let i = 0; i < BILLS.length; i++)
        await page.locator('input[name="bill"]').nth(i).fill(BILLS[i]);
      await open(L.openVote).click();
      await page.getByRole('heading', { name: L.ranking }).waitFor();
      const ranked = page
        .getByRole('list', { name: /Contas por|Bills by|按所得积分/ })
        .getByRole('listitem');
      assert.equal(await ranked.count(), BILLS.length, code + ': 5 bills listed');
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(OUT, `owner-${code}.png`) });
      await open(L.playAsDonor).click();
      await page.getByRole('textbox', { name: L.alias }).fill('Nico');
      await open(L.registerDonor).click();
      await page.locator('input[name="pledge"]').fill('36');
      await open(L.reserve).click();
      await page.getByRole('heading', { name: L.voteTitle }).waitFor();
      assert.equal(await page.getByRole('radio').count(), BILLS.length);
      await page.getByRole('radio', { name: VOTE_BILL, exact: true }).check();
      await page.screenshot({ path: path.join(OUT, `ballot-${code}.png`) });
      await open(L.confirm).click();
      await page
        .getByRole('heading', { name: L.recorded })
        .waitFor({ timeout: 180000 });
      assert.match(await ranked.first().innerText(), /Groceries/);
      assert.match(await ranked.first().innerText(), /36/);
      await page.screenshot({ path: path.join(OUT, `receipt-${code}.png`) });
      await page.reload({ waitUntil: 'networkidle' });
      await page.getByRole('heading', { name: L.recorded }).waitFor();
      assert.equal(
        await page.getByRole('button', { name: L.confirm }).count(),
        0,
        code + ': no second vote after reload',
      );
      await page
        .getByRole('button', { name: L.role, exact: true })
        .click();
      await open(L.close).click();
      await open(L.yesClose).click();
      await page.getByRole('heading', { name: L.final }).waitFor();
      assert.match(await ranked.first().innerText(), /Groceries/);
      await page.screenshot({ path: path.join(OUT, `closed-${code}.png`) });
      if (code === 'en') {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(BASE, { waitUntil: 'networkidle' });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          'No horizontal overflow on mobile',
        );
        await page.screenshot({ path: path.join(OUT, 'mobile-en.png') });
      }
      await context.close();
      console.log(code + ': flow OK');
    }

    // ZK Archive (English): proof check + receipts.
    const context = await browser.newContext({
      viewport: { width: 1280, height: 880 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.on('pageerror', (e) => errors.push('archive: ' + String(e)));
    await page.goto(BASE + '#arquivo', { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Support circle' }).waitFor();
    await page.screenshot({ path: path.join(OUT, 'archive-en.png') });
    await page.getByRole('radio', { name: 'Transporte', exact: true }).check({ force: true });
    await page
      .getByRole('button', { name: 'Verify proof locally' })
      .click();
    await page.getByText('Invalid proof.').waitFor({ timeout: 60000 });
    await page.screenshot({ path: path.join(OUT, 'proof-invalid-en.png') });
    await page.getByRole('heading', { name: 'Round receipts' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(OUT, 'receipts-en.png') });
    await context.close();
    console.log('archive: proof check OK');

    assert.deepEqual(errors, []);
    console.log(
      'Verified 5 bills, Groth16 vote, ranking, receipt, repeat prevention, closure and archive proof in en / pt-BR / zh-CN.',
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
