/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient, SpotifyError } from './http.ts';
import { getAllPages, getEntries } from './playlists.ts';

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

function client(responses: (Response | Error)[], opts: { refresh?: () => Promise<string | null> } = {}) {
  const calls: { url: string; auth: string }[] = [];
  const sleeps: number[] = [];
  const request = createClient({
    getToken: async () => 'old',
    refresh: opts.refresh ?? (async () => 'new'),
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, auth: (init.headers as Record<string, string>).Authorization });
      const next = responses.shift();
      if (!next) throw new Error('no more responses');
      if (next instanceof Error) throw next;
      return next;
    }) as typeof fetch,
    sleep: async (ms) => void sleeps.push(ms),
  });
  return { request, calls, sleeps };
}

test('pagination follows next links and normalizes every item', async () => {
  const { request, calls } = client([
    json(200, { items: [{ item: { type: 'track', uri: 'u1', name: 'One', artists: [{ id: 'a', name: 'A' }] } }], next: 'https://api.spotify.com/v1/p2', total: 2 }),
    json(200, { items: [null], next: null, total: 2 }),
  ]);
  const progress: number[] = [];
  const entries = await getEntries(request, 'pl', (n) => progress.push(n));
  assert.equal(entries.length, 2);
  assert.equal(entries[1].kind, 'missing');
  assert.equal(calls[1].url, 'https://api.spotify.com/v1/p2');
  assert.deepEqual(progress, [1, 2]);
});

test('a failing page fails the whole load instead of returning a partial list', async () => {
  const { request } = client([json(200, { items: [{}], next: 'https://api.spotify.com/v1/p2', total: 2 }), json(404, { error: { message: 'gone' } })]);
  await assert.rejects(getAllPages(request, '/x'), (e: SpotifyError) => e.kind === 'notFound');
});

test('expired token: refreshes once and retries with the new token', async () => {
  const { request, calls } = client([json(401, {}), json(200, { ok: 1 })]);
  assert.deepEqual(await request('/me'), { ok: 1 });
  assert.deepEqual(calls.map((c) => c.auth), ['Bearer old', 'Bearer new']);
});

test('expired session that cannot be refreshed reports auth error', async () => {
  const { request } = client([json(401, {})], { refresh: async () => null });
  await assert.rejects(request('/me'), (e: SpotifyError) => e.kind === 'auth');
});

test('denied permission (403) is not retried', async () => {
  const { request, calls } = client([json(403, { error: { message: 'Forbidden' } })]);
  await assert.rejects(request('/me'), (e: SpotifyError) => e.kind === 'forbidden' && e.status === 403);
  assert.equal(calls.length, 1);
});

test('429 waits for Retry-After, then succeeds', async () => {
  const { request, sleeps } = client([json(429, {}, { 'Retry-After': '3' }), json(200, { ok: 1 })]);
  assert.deepEqual(await request('/me'), { ok: 1 });
  assert.deepEqual(sleeps, [3000]);
});

test('network errors retry with backoff, then give up honestly', async () => {
  const err = new TypeError('Network request failed');
  const { request, calls } = client([err, err, err, err, err]);
  await assert.rejects(request('/me'), (e: SpotifyError) => e.kind === 'network');
  assert.equal(calls.length, 5);
});

test('no token means not connected', async () => {
  const request = createClient({ getToken: async () => null, refresh: async () => null });
  await assert.rejects(request('/me'), (e: SpotifyError) => e.kind === 'auth');
});
