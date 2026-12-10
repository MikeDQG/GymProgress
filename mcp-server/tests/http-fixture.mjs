import { once } from 'node:events';
import { createServer } from 'node:http';

export const exerciseId = 'c2c299d6-ff85-485e-a84c-0df43352b840';
export const programId = 'dc5a9a2c-fe49-4ecf-98dc-296a5c43ebfb';
const testPassword = 'TEST_ONLY';

export async function testHttp({ rejectLogin = false, expireFirstToken = false } = {}) {
  const requests = [];
  const programs = [];
  let logins = 0;
  const server = createServer(async (req, res) => {
    function json(status, data) {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    }

    requests.push(`${req.method} ${req.url}`);
    if (req.url === '/auth/v1/token?grant_type=password') {
      const body = await readBody(req);
      if (
        rejectLogin ||
        req.headers.apikey !== 'test-publishable-key' ||
        body.email !== 'agent@example.test' ||
        body.password !== testPassword
      ) {
        return json(400, { code: 'invalid_credentials', message: testPassword });
      }
      logins++;
      return json(200, {
        access_token: `test-token-${logins}`,
        refresh_token: 'test-refresh',
        token_type: 'bearer',
        expires_in: 3600,
        user: { id: 'test-account', email: body.email },
      });
    }
    if (expireFirstToken && req.headers.authorization === 'Bearer test-token-1') {
      return json(401, { error: 'Testna seja je potekla.' });
    }
    if (req.headers.authorization !== `Bearer test-token-${logins}` || !logins) {
      return json(401, { error: 'Prijava je obvezna.' });
    }
    if (req.url === '/api/exercises') return json(200, [{ id: exerciseId, name: 'Počep' }]);
    if (req.url === '/api/programs' && req.method === 'POST') {
      const payload = await readBody(req);
      if (payload.exercises.some((exercise) => exercise.exercise_id !== exerciseId)) {
        return json(400, { error: 'Vaja ne obstaja.' });
      }
      programs.push({
        id: programId,
        name: payload.name,
        description: payload.description ?? '',
        program_exercises: payload.exercises.map((exercise, index) => ({
          ...exercise,
          position: index + 1,
          program_id: programId,
          exercises: { name: 'Počep' },
        })),
      });
      return json(201, programId);
    }
    if (req.url === '/api/programs') return json(200, programs);
    json(404, { error: 'Testna pot ne obstaja.' });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    env: {
      GYMPROGRESS_API_URL: `${origin}/api`,
      GYMPROGRESS_SUPABASE_URL: origin,
      GYMPROGRESS_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
      GYMPROGRESS_AGENT_EMAIL: 'agent@example.test',
      GYMPROGRESS_AGENT_PASSWORD: testPassword,
    },
    requests,
    programs,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
