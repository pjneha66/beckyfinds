import test from 'node:test';
import assert from 'node:assert/strict';
import { mobileLive } from '../mobile-live.mjs';

test('code-free sessions restrict destinations, launches and disconnects', async () => {
  const origin = 'https://example.com';
  const url = 'https://readcomicsonline.ru/comic/example/1';
  const sessionId = crypto.randomUUID();
  let closed;
  const env = { LIVE_SIGNING_KEY: 'test', LIVE_STARTS: { limit: async () => ({success:true}) }, BROWSER: {
    acquire: async ({guardrails}) => {
      assert.deepEqual(guardrails.allowedDomains,['readcomicsonline.ru','*.readcomicsonline.ru','challenges.cloudflare.com']);
      return {sessionId};
    },
    devtools: {newTarget: async (_, target) => {assert.equal(target,url); return {id:'issue'};}},
    getLiveView: async (_, options) => ({devtoolsFrontendUrl: options.targetId}),
    closeSession: async id => {closed=id;}
  }};
  const send = (body, from=origin) => mobileLive(new Request(origin + '/api/live', {
    method:'POST', headers: {origin:from, 'Content-Type':'application/json'}, body:JSON.stringify(body)
  }),env);
  assert.equal((await send({url},'https://other.example')).status,403);
  assert.equal((await send({url:'https://batcave.biz.example/'})).status,400);
  const result = await send({url});
  const {link,session} = await result.json();
  assert.equal(link,'issue');
  assert.equal((await send({close:session.replace(sessionId,crypto.randomUUID())})).status,403);
  assert.equal((await send({check:session.replace('issue','other')})).status,403);
  for (const [title,state] of [['Just a moment...', 'verifying'],['403 Forbidden','blocked'],['Issue #1','other']]) {
    env.BROWSER.devtools.getTarget = async (id, tab) => {
      assert.equal(id,sessionId);
      assert.equal(tab,'issue');
      return {title};
    };
    assert.deepEqual(await (await send({check:session})).json(),{state});
  }
  assert.equal(closed,undefined);
  env.LIVE_STARTS.limit = async () => ({success:false});
  assert.equal((await send({url})).status,429);
  assert.equal((await send({close:session})).status,200);
  assert.equal(closed,sessionId);
});
