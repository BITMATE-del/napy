'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createTransport, robotsPolicy} = require('../ipo-http');

const ORIGIN = 'https://ustock.naver.com';
const response = (body, status = 200, headers = {}) => new Response(body, {status, headers});

test('robots uses the longest path match, allow on a tie, and the most specific agent group', () => {
  const text = 'User-agent: *\nDisallow: /service/\nAllow: /service/ipo/\nDisallow: /service/ipo/private\nAllow: /service/ipo/private\n';
  assert.equal(robotsPolicy(text, ORIGIN + '/service/stock').allowed, false);
  assert.equal(robotsPolicy(text, ORIGIN + '/service/ipo/123').allowed, true);
  assert.equal(robotsPolicy(text, ORIGIN + '/service/ipo/private').allowed, true);
  assert.equal(robotsPolicy('User-agent: *\nDisallow: /\nUser-agent: NapyIPOCollector\nAllow: /service/ipo\nCrawl-delay: 3\n', ORIGIN + '/service/ipo').allowed, true);
  assert.equal(robotsPolicy('User-agent: *\nDisallow: /\nUser-agent: NapyIPOCollector\nAllow: /service/ipo\nCrawl-delay: 3\n', ORIGIN + '/service/ipo').crawlDelayMs, 3000);
  assert.equal(robotsPolicy('User-agent: *\nDisallow: /*?private=1$\n', ORIGIN + '/service/ipo?private=1').allowed, false);
  assert.equal(robotsPolicy('User-agent: *\nDisallow: /*?private=1$\n', ORIGIN + '/service/ipo?private=12').allowed, true);
});

test('an HTML access-block response cannot be mistaken for robots permission and is retried after its failure TTL', async () => {
  let now = Date.UTC(2026, 11, 18), calls = [];
  const transport = createTransport({clock: () => now, minGapMs: 0, fetchImpl: async url => {
    calls.push(url);
    return response('<html><body>Access denied</body></html>', 200, {'content-type': 'text/html'});
  }});
  await assert.rejects(transport.get(ORIGIN + '/service/ipo'), {code: 'blocked'});
  await assert.rejects(transport.get(ORIGIN + '/service/ipo'), {code: 'blocked'});
  assert.deepEqual(calls, [ORIGIN + '/robots.txt']);
  now += 15 * 60 * 1000 + 1;
  await assert.rejects(transport.get(ORIGIN + '/service/ipo'), {code: 'blocked'});
  assert.equal(calls.length, 2);
  assert.ok(calls.every(url => url.endsWith('/robots.txt')));
});

test('fresh cache and conditional 304 preserve the original validated text and content hash', async () => {
  let now = Date.UTC(2026, 11, 18), pageRequests = 0, robotsRequests = 0;
  const transport = createTransport({clock: () => now, minGapMs: 0, fetchImpl: async (url, init) => {
    if (url.endsWith('/robots.txt')) { robotsRequests++; return response('User-agent: *\nAllow: /'); }
    pageRequests++;
    if (pageRequests === 1) return response('<table><tr><td>태석광학</td></tr></table>', 200, {'content-type': 'text/html; charset=utf-8', etag: '"ipo-v1"'});
    assert.equal(init.headers['If-None-Match'], '"ipo-v1"');
    return response(null, 304, {etag: '"ipo-v1"'});
  }});
  const first = await transport.get(ORIGIN + '/service/ipo');
  now += 1000;
  const cached = await transport.get(ORIGIN + '/service/ipo', {maxAgeMs: 60000});
  assert.equal(cached.cached, true);
  assert.equal(pageRequests, 1);
  now += 60000;
  const revalidated = await transport.get(ORIGIN + '/service/ipo', {maxAgeMs: 60000});
  assert.equal(revalidated.status, 304);
  assert.equal(revalidated.text, first.text);
  assert.equal(revalidated.contentHash, first.contentHash);
  assert.notEqual(revalidated.checkedAt, first.checkedAt);
  assert.equal(robotsRequests, 1);
  assert.equal(pageRequests, 2);
});

test('collector rejects unapproved URLs and cross-host redirects without requesting the target', async () => {
  const calls = [];
  const transport = createTransport({minGapMs: 0, fetchImpl: async url => {
    calls.push(url);
    if (url.endsWith('/robots.txt')) return response('User-agent: *\nAllow: /');
    return response(null, 302, {location: 'https://dart.fss.or.kr/another-path'});
  }});
  await assert.rejects(transport.get('http://ustock.naver.com/service/ipo'), {code: 'blocked'});
  await assert.rejects(transport.get('https://unapproved.invalid/service/ipo'), {code: 'blocked'});
  await assert.rejects(transport.get('https://user:pass@ustock.naver.com/service/ipo'), {code: 'blocked'});
  assert.equal(calls.length, 0);
  await assert.rejects(transport.get(ORIGIN + '/service/ipo'), {code: 'blocked'});
  assert.deepEqual(calls, [ORIGIN + '/robots.txt', ORIGIN + '/service/ipo']);
});

test('missing robots is handled separately from a body block and HTTP throttling', async () => {
  let kind = 'throttled';
  const transport = createTransport({minGapMs: 0, fetchImpl: async url => {
    if (url.endsWith('/robots.txt')) return response('', 404);
    if (kind === 'throttled') return response('', 429, {'retry-after': '90'});
    return response('<html>Verify you are human</html>');
  }});
  await assert.rejects(transport.get(ORIGIN + '/service/ipo'), err => err.code === 'blocked' && err.httpStatus === 429 && err.retryAfterMs === 90000);
  kind = 'challenge';
  await assert.rejects(transport.get(ORIGIN + '/service/ipo'), {code: 'blocked'});
});

test('streamed response length is bounded even when content-length is absent', async () => {
  const transport = createTransport({minGapMs: 0, maxBytes: 64, fetchImpl: async url => {
    if (url.endsWith('/robots.txt')) return response('User-agent: *\nAllow: /');
    return response('x'.repeat(100));
  }});
  await assert.rejects(transport.get(ORIGIN + '/service/ipo'), {code: 'parse_error'});
});
