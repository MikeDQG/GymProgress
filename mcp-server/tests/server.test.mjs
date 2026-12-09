import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { exerciseId, programId, testHttp } from './http-fixture.mjs';

async function clientFor(t, env) {
  const client = new Client({ name: 'gymprogress-test', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../dist/server.js', import.meta.url))],
    env,
  });
  t.after(() => client.close());
  await client.connect(transport);
  return client;
}

test('objavi orodja, prebere vir ter ustvari in prebere isti program prek stdio', async (t) => {
  const api = await testHttp();
  t.after(api.close);
  const client = await clientFor(t, api.env);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    'create_program',
    'list_exercises',
    'list_programs',
  ]);
  const { resources } = await client.listResources();
  const uri = 'gymprogress://model/program';
  assert.equal(resources[0].uri, uri);
  const resource = await client.readResource({ uri });
  assert.match(resource.contents[0].text, /exercise_id/);

  const listed = await client.callTool({ name: 'list_exercises' });
  assert.deepEqual(listed.structuredContent, { exercises: [{ id: exerciseId, name: 'Počep' }] });
  const exercise = {
    exercise_id: listed.structuredContent.exercises[0].id,
    target_sets: 3,
    target_reps: 10,
  };
  const created = await client.callTool({
    name: 'create_program',
    arguments: { name: '  MCP demo  ', exercises: [exercise] },
  });
  assert.deepEqual(created.structuredContent, { id: programId });
  const programs = await client.callTool({ name: 'list_programs' });
  assert.deepEqual(programs.structuredContent, {
    programs: [
      {
        id: created.structuredContent.id,
        name: 'MCP demo',
        description: '',
        program_exercises: [{ ...exercise, position: 1 }],
      },
    ],
  });
  assert.deepEqual(api.requests, [
    'POST /auth/v1/token?grant_type=password',
    'GET /api/exercises',
    'POST /api/programs',
    'GET /api/programs',
  ]);
});

test('neveljaven program zavrne pred prijavo ali klicem API-ja', async (t) => {
  const api = await testHttp();
  t.after(api.close);
  const client = await clientFor(t, api.env);
  const exercise = { exercise_id: exerciseId, target_sets: 3, target_reps: 10 };
  for (const arguments_ of [
    { name: ' ', exercises: [exercise] },
    { name: 'Test', exercises: [] },
    { name: 'Test', exercises: [{ ...exercise, exercise_id: 'napačen' }] },
    { name: 'Test', exercises: [{ ...exercise, target_sets: 0 }] },
    { name: 'Test', exercises: [{ ...exercise, target_reps: 1001 }] },
  ]) {
    const result = await client.callTool({ name: 'create_program', arguments: arguments_ });
    assert.equal(result.isError, true);
  }
  assert.deepEqual(api.requests, []);
});

test('ob zavrnjeni seji ponovi prijavo in prvi klic za zapis ustvari en program', async (t) => {
  const api = await testHttp({ expireFirstToken: true });
  t.after(api.close);
  const client = await clientFor(t, api.env);
  const result = await client.callTool({
    name: 'create_program',
    arguments: {
      name: 'TEST_ONLY',
      exercises: [{ exercise_id: exerciseId, target_sets: 3, target_reps: 10 }],
    },
  });
  assert.deepEqual(result.structuredContent, { id: programId });
  assert.equal(api.programs.length, 1);
  assert.deepEqual(api.requests, [
    'POST /auth/v1/token?grant_type=password',
    'POST /api/programs',
    'POST /auth/v1/token?grant_type=password',
    'POST /api/programs',
  ]);
});

test('manjkajoče poverilnice in neuspešno prijavo opiše brez razkritja odgovora Auth', async (t) => {
  const api = await testHttp({ rejectLogin: true });
  t.after(api.close);
  const missing = await clientFor(t, { ...api.env, GYMPROGRESS_AGENT_PASSWORD: '' });
  const missingResult = await missing.callTool({ name: 'list_exercises' });
  assert.equal(missingResult.isError, true);
  assert.match(missingResult.content[0].text, /Manjka.*GYMPROGRESS_AGENT_PASSWORD/);

  const invalid = await clientFor(t, api.env);
  const invalidResult = await invalid.callTool({ name: 'list_exercises' });
  assert.equal(invalidResult.isError, true);
  assert.match(invalidResult.content[0].text, /Prijava.*ni uspela/);
  assert.doesNotMatch(JSON.stringify(invalidResult), /TEST_ONLY/);
});

test('pri nedosegljivem API-ju vrne razumljivo napako orodja', async (t) => {
  const auth = await testHttp();
  t.after(auth.close);
  const client = await clientFor(t, { ...auth.env, GYMPROGRESS_API_URL: 'http://127.0.0.1:0/api' });
  const result = await client.callTool({ name: 'list_programs' });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /API GymProgress ni dosegljiv/);
});
