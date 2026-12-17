'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {setImmediate: immediate} = require('node:timers/promises');
const {createEngine} = require('../ipo-engine');

const HOUR = 3600000;
const ORIGIN = 'https://ustock.naver.com';
const baseTime = Date.UTC(2026, 11, 18, 0, 0, 0);
const row = (extra = {}) => ({code: '0259N0', company: '검증기업', subscriptionStart: '2027-01-11', subscriptionEnd: '2027-01-12', offeringPrice: 2000, sourceUrl: ORIGIN + '/service/ipo/0259N0', ...extra});
const source = (id, collect, extra = {}) => ({id, label: id, url: ORIGIN + '/service/ipo', intervalMs: HOUR, priority: 70, collect, ...extra});

function harness(t, sources) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'napy-ipo-engine-'));
  const dataPath = path.join(directory, 'ipo-engine.json');
  const logs = [], engines = [];
  let now = baseTime;
  const logger = Object.fromEntries(['info','warn','error','log'].map(level => [level, line => logs.push({level, line})]));
  const make = (overrides = {}) => {
    const engine = createEngine({dataPath, sources, clock: () => now, logger, minGapMs: 0, ...overrides});
    engines.push(engine); return engine;
  };
  t.after(() => { for (const engine of engines) engine.stop(); fs.rmSync(directory, {recursive: true, force: true}); });
  return {directory, dataPath, logs, make, advance: ms => { now += ms; }, time: () => now};
}

test('collection saves canonical alphanumeric identifiers, field evidence, and an atomic schema-2 snapshot', async t => {
  const h = harness(t, [source('public', async () => ({records: [row({code: '0259n0'})]}))]);
  const engine = h.make(), result = await engine.refresh();
  assert.equal(result.success, 1); assert.equal(result.persisted, true);
  const record = engine.find('0259N0');
  assert.equal(record.id, 'ipo:0259N0'); assert.equal(record.code, '0259N0');
  assert.equal(record.provenance.subscriptionStart.source, 'public');
  assert.equal(record.provenance.subscriptionStart.sourceUrl, ORIGIN + '/service/ipo/0259N0');
  assert.equal(record.provenance.subscriptionStart.observedAt, new Date(baseTime).toISOString());
  assert.match(record.provenance.subscriptionStart.contentHash, /^[a-f0-9]{64}$/);
  assert.equal(engine.health().status, 'ready');
  const disk = JSON.parse(fs.readFileSync(h.dataPath, 'utf8'));
  assert.equal(disk.schemaVersion, 2); assert.equal(disk.records.length, 1);
  assert.equal(fs.statSync(h.dataPath).mode & 0o777, 0o600);
  assert.ok(!fs.readdirSync(h.directory).some(name => name.endsWith('.tmp')));
  assert.ok(Date.parse(engine.diagnostics().sources.public.nextRunAt) > h.time());
});

test('unchanged observations do not create changes; omitted fields keep their age, while explicit null corrects a prior value', async t => {
  let payload = row();
  const h = harness(t, [source('public', async () => ({records: [payload]}))]);
  const engine = h.make(); await engine.refresh();
  const original = engine.find('0259N0'), changes = engine.snapshot().changes.length;
  h.advance(1000); await engine.refresh(true);
  assert.equal(engine.snapshot().changes.length, changes);
  assert.equal(engine.find('0259N0').updatedAt, original.updatedAt);
  const lastFullCheck = engine.find('0259N0').provenance.subscriptionStart.observedAt;
  payload = {code: '0259N0', company: '검증기업', sourceUrl: ORIGIN + '/service/ipo/0259N0'};
  h.advance(1000); await engine.refresh(true);
  assert.equal(engine.find('0259N0').subscriptionStart, '2027-01-11');
  assert.equal(engine.find('0259N0').provenance.subscriptionStart.observedAt, lastFullCheck);
  assert.equal(engine.snapshot().changes.length, changes);
  payload = {...payload, offeringPrice: null};
  h.advance(1000); await engine.refresh(true);
  assert.equal(engine.find('0259N0').offeringPrice, null);
  const priceChange = engine.snapshot().changes.find(change => change.fields.offeringPrice && change.fields.offeringPrice.after === null);
  assert.equal(priceChange.fields.offeringPrice.before, 2000);
  assert.equal(priceChange.fields.offeringPrice.source, 'public');
});

test('identical names with different stock codes remain separate and an ambiguous name-only observation is not merged', async t => {
  const h = harness(t, [source('public', async () => ({records: [row(), row({code: '0221D0'})]})), source('second', async () => ({records: [{company: '검증기업', offeringPrice: 7000, sourceUrl: ORIGIN + '/service/ipo'}]}))]);
  const engine = h.make(); await engine.refresh();
  assert.equal(engine.snapshot().total, 3);
  assert.equal(engine.find('0259N0').offeringPrice, 2000);
  assert.equal(engine.find('0221D0').offeringPrice, 2000);
  assert.equal(engine.snapshot().records.filter(record => !record.code).length, 1);
});

test('fresh source priority retains contradictory evidence, and a stale preferred source yields to a fresh observation', async t => {
  let preferredFails = false;
  const h = harness(t, [
    source('preferred', async () => { if (preferredFails) throw Object.assign(new Error('temporary unavailable'), {code: 'network_error'}); return {records: [row({offeringPrice: 2100})]}; }, {priority: 100, staleAfterMs: 2 * HOUR}),
    source('secondary', async () => ({records: [row({offeringPrice: 2200})]}), {priority: 60, staleAfterMs: 2 * HOUR})
  ]);
  const engine = h.make(); await engine.refresh();
  assert.equal(engine.find('0259N0').offeringPrice, 2100);
  assert.equal(engine.find('0259N0').provenance.offeringPrice.source, 'preferred');
  const conflict = engine.find('0259N0').conflicts.find(value => value.field === 'offeringPrice');
  assert.equal(conflict.alternatives[0].value, 2200);
  preferredFails = true; h.advance(3 * HOUR); await engine.refresh(true);
  assert.equal(engine.find('0259N0').offeringPrice, 2200);
  assert.equal(engine.find('0259N0').provenance.offeringPrice.source, 'secondary');
  assert.equal(engine.diagnostics().sources.preferred.status, 'network_error');
  assert.equal(engine.diagnostics().sources.preferred.stale, true);
});

test('an invalid date rejects the entire source batch, retains the last good values, and backs off before retrying', async t => {
  let calls = 0, invalid = false;
  const h = harness(t, [source('public', async () => { calls++; return {records: invalid ? [row({offeringPrice: 9000}), row({code: '0221D0', subscriptionStart: '2027-02-30'})] : [row()]}; })]);
  const engine = h.make(); await engine.refresh();
  invalid = true; h.advance(1000); await engine.refresh(true);
  assert.equal(engine.diagnostics().sources.public.status, 'parse_error');
  assert.equal(engine.find('0259N0').offeringPrice, 2000);
  assert.equal(engine.find('0221D0'), null);
  const nextRun = Date.parse(engine.diagnostics().sources.public.nextRunAt);
  assert.ok(nextRun >= h.time() + 15 * 60000);
  await engine.refresh(); assert.equal(calls, 2);
  h.advance(nextRun - h.time()); invalid = false; await engine.refresh();
  assert.equal(calls, 3); assert.equal(engine.diagnostics().sources.public.status, 'ok');
  assert.equal(engine.diagnostics().sources.public.consecutiveFailures, 0);
});

test('a valid empty collection and a failed collection keep prior observations without refreshing field dates', async t => {
  let mode = 'data';
  const h = harness(t, [source('public', async () => {
    if (mode === 'error') throw Object.assign(new Error('temporary unavailable'), {code: 'network_error'});
    return {records: mode === 'empty' ? [] : [row()]};
  })]);
  const engine = h.make(); await engine.refresh();
  const original = engine.find('0259N0');
  mode = 'empty'; h.advance(HOUR); await engine.refresh(true);
  assert.equal(engine.diagnostics().sources.public.status, 'ok_empty');
  assert.equal(engine.find('0259N0').provenance.subscriptionStart.observedAt, original.provenance.subscriptionStart.observedAt);
  const lastSuccess = engine.diagnostics().sources.public.lastSuccess;
  mode = 'error'; h.advance(30 * HOUR); await engine.refresh(true);
  assert.equal(engine.diagnostics().sources.public.status, 'network_error');
  assert.equal(engine.diagnostics().sources.public.lastSuccess, lastSuccess);
  assert.equal(engine.find('0259N0').subscriptionStart, original.subscriptionStart);
  assert.equal(engine.find('0259N0').stale, true);
  assert.equal(engine.snapshot().status, 'degraded');
});

test('concurrent refresh requests coalesce into one collection and one change set', async t => {
  let release, calls = 0;
  const gate = new Promise(resolve => { release = resolve; });
  const h = harness(t, [source('public', async () => { calls++; await gate; return {records: [row()]}; })]);
  const engine = h.make(), first = engine.refresh(true), second = engine.refresh(true);
  assert.strictEqual(first, second); assert.equal(calls, 1);
  release(); await Promise.all([first, second]);
  assert.equal(calls, 1); assert.equal(engine.snapshot().changes.length, 1);
  assert.equal(engine.diagnostics().runs.length, 1);
});

test('restart restores collector state and source evidence; corrupted primary JSON recovers from the previous atomic backup', async t => {
  const seenStates = [];
  const h = harness(t, [source('public', async ({state}) => { seenStates.push(state.cursor || 0); return {records: [row()], nextState: {cursor: (state.cursor || 0) + 1}}; })]);
  const first = h.make(); await first.refresh(); first.stop();
  const second = h.make();
  assert.equal(second.find('0259N0').offeringPrice, 2000);
  assert.equal(second.find('0259N0').provenance.subscriptionStart.source, 'public');
  h.advance(HOUR); await second.refresh(true); second.stop();
  assert.deepEqual(seenStates, [0, 1]);
  assert.ok(fs.existsSync(h.dataPath + '.bak'));
  fs.writeFileSync(h.dataPath, '{truncated');
  const recovered = h.make();
  assert.equal(recovered.find('0259N0').subscriptionStart, '2027-01-11');
  assert.ok(h.logs.some(log => log.line.includes('recovered_backup')));
  await recovered.refresh(true);
  assert.equal(JSON.parse(fs.readFileSync(h.dataPath, 'utf8')).schemaVersion, 2);
  assert.equal(recovered.health().persisted, true);
});

test('startup collection and one-minute scheduler ticks honor nextRunAt, and stop cancels future work', async t => {
  let calls = 0;
  const h = harness(t, [source('public', async () => { calls++; return {records: [row()]}; })]);
  t.mock.timers.enable({apis: ['setTimeout', 'setInterval']});
  const engine = h.make(); engine.start(); engine.start();
  t.mock.timers.tick(2000); await immediate();
  assert.equal(calls, 1);
  t.mock.timers.tick(60000); await immediate(); assert.equal(calls, 1);
  h.advance(HOUR); t.mock.timers.tick(60000); await immediate();
  assert.equal(calls, 2);
  engine.stop(); h.advance(HOUR); t.mock.timers.tick(60000); await immediate();
  assert.equal(calls, 2);
});

test('disk write failure is reported separately from successful collection and never claims a persisted healthy result', async t => {
  const h = harness(t, [source('public', async () => ({records: [row()]}))]);
  const obstruction = path.join(h.directory, 'not-a-directory'); fs.writeFileSync(obstruction, 'fixture');
  const engine = h.make({dataPath: path.join(obstruction, 'ipo-engine.json')});
  const result = await engine.refresh();
  assert.equal(result.success, 1); assert.equal(result.persisted, false);
  assert.equal(engine.find('0259N0').offeringPrice, 2000);
  assert.equal(engine.health().persisted, false);
  assert.equal(engine.health().status, 'degraded');
  assert.ok(engine.diagnostics().persistenceError);
});

test('a partial date correction is validated against retained dates before committing any row in the batch', async t => {
  let partial = false;
  const h = harness(t, [source('public', async () => ({records: partial ? [
    row({code: '0221D0', offeringPrice: 9000}),
    {code: '0259N0', company: '검증기업', subscriptionStart: '2027-01-20', sourceUrl: ORIGIN + '/service/ipo/0259N0'}
  ] : [row(), row({code: '0221D0', offeringPrice: 3000})]}))]);
  const engine = h.make(); await engine.refresh();
  partial = true; h.advance(HOUR); await engine.refresh(true);
  assert.equal(engine.diagnostics().sources.public.status, 'parse_error');
  assert.equal(engine.find('0259N0').subscriptionStart, '2027-01-11');
  assert.equal(engine.find('0259N0').subscriptionEnd, '2027-01-12');
  assert.equal(engine.find('0221D0').offeringPrice, 3000);
});

test('a later list observation preserves the earlier detail URL for fields it did not re-observe', async t => {
  let listOnly = false;
  const detailUrl = ORIGIN + '/service/ipo/0259N0', listUrl = ORIGIN + '/service/ipo';
  const h = harness(t, [source('public', async () => ({records: [listOnly ?
    {code: '0259N0', company: '검증기업', phase: 'offer', sourceUrl: listUrl} : row()]}))]);
  const engine = h.make(); await engine.refresh();
  const observedAt = engine.find('0259N0').provenance.subscriptionStart.observedAt;
  listOnly = true; h.advance(HOUR); await engine.refresh(true);
  const current = engine.find('0259N0');
  assert.equal(current.sourceUrl, listUrl);
  assert.equal(current.provenance.phase.sourceUrl, listUrl);
  assert.equal(current.provenance.subscriptionStart.sourceUrl, detailUrl);
  assert.equal(current.provenance.offeringPrice.sourceUrl, detailUrl);
  assert.equal(current.provenance.subscriptionStart.observedAt, observedAt);
  const restored = h.make().find('0259N0');
  assert.equal(restored.provenance.subscriptionStart.sourceUrl, detailUrl);
});
