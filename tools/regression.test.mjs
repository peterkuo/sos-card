import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const calc = createRequire(import.meta.url)('../app.js');

test('disjoint changes survive either order and unseen drafts stay unconfirmed', () => {
  const base = { ...calc.EMPTY_PROFILE, hospital:'QA-BASE' };
  for (const [one,two] of [['name','address'],['address','name']]) {
    const first = {...base,[one]:'A'};
    const second = {...base,[two]:'B'};
    const both = calc.mergeCard(base,second,first,[one],false);
    assert.deepEqual(both.result,{...first,[two]:'B'});
    const saved = calc.mergeCard(first,first,both.result,both.pending,true);
    assert.deepEqual(saved.pending,[two]);
    assert.deepEqual(calc.mergeCard(second,second,saved.result,saved.pending,true).pending,[]);
  }
});

test('same-field conflicts and a remote deletion cannot be overwritten silently', () => {
  const base = {...calc.EMPTY_PROFILE, name:'A'};
  for (const name of ['B','']) assert.equal(calc.mergeCard(base,{...base,name:'C'},{...base,name},[],true),null);
});

test('only user-supplied profile fields enter emergency output', () => {
  for (const field of ['name','address']) {
    const clean = calc.sanitizeProfile({schemaVersion:1,[field]:'QA-ONLY'});
    assert.deepEqual(clean, {...calc.EMPTY_PROFILE,[field]:'QA-ONLY'});
    const text = calc.buildQrPayload(clean, {});
    assert.match(text,/QA-ONLY/);
    assert.doesNotMatch(text,/\n(?:B|A|C|H|C1|C2):/);
  }
});
test('invalid and missing phone numbers never turn into a dial request', () => {
  for (const phone of ['', ' ', 'QA!!', 'QA123', '+', '++987', '1+234','*123#','tel:123', '0', '12', '0-9-', '01234567890123456']) {
    assert.equal(calc.cleanDialNumber(phone), '', phone);
  }
  assert.equal(calc.cleanDialNumber('+1 (202) 555-0142'), '+12025550142');
});
test('18 locales explain the review guard and invalid phones', () => {
  const {messages} = createRequire(import.meta.url)('../locales.js');
  assert.equal(Object.keys(messages).length,18);
  for (const t of Object.values(messages)) {
    for (const key of ['draft','reviewText','invalidPhone','previewSample','storeError']) assert.ok(t[key]);
  }
});
test('only the view constructs an example and stored drafts cannot export', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../app.js',import.meta.url),'utf8');
  assert.equal(src.match(/sampleFor\(/g).length,2);
  assert.match(src,/isSample \? sampleFor\(t\) : allowed \? profile : EMPTY_PROFILE/);
  assert.match(src,/!isSample && confirmed && !legacy/);
});

test('dialing uses a test double and only receives a validated number', async () => {
  const {runInNewContext} = await import('node:vm');
  const src = (await import('node:fs')).readFileSync(new URL('../app.js',import.meta.url),'utf8');
  const calls = [];
  const dial = runInNewContext('(' + src.match(/function dialPhone[\s\S]*?\n  \}/)[0] + ')',
    {cleanDialNumber:calc.cleanDialNumber,location:{assign:url=>calls.push(url)}});
  for (const value of ['', 'QA!!', '+1 (202) 555-0142']) dial(value);
  assert.deepEqual(calls,['tel:+12025550142']);
});
