import { createServer } from 'node:http';

/**
 * Stands in for Supabase in the tests, as the real database is in another repository. It keeps rows like the schema
 * `body` of oevDB, for one person. Started by playwright.config.ts.
 */
const PORT = 54998;
const PERSON = {
  id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'adi@example.com', app_metadata: {}, user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
};
const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
function newSession() {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const access_token = [part({ alg: 'HS256', typ: 'JWT' }), part({ sub: PERSON.id, email: PERSON.email, role: 'authenticated', exp: expires_at }), 'c2ln'].join('.');
  return { access_token, refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600, expires_at, user: PERSON };
}

type Row = Record<string, unknown> & { id: string; rev: number };
let tables: Record<string, Map<string, Row>> = {};
let rev = 0;

const functions: Record<string, () => unknown> = {
  join_app: () => null,
  my_profile: () => ({ username: 'adi.k', displayName: 'Adi', avatarPath: null }),
  my_settings: () => ({ accentTheme: null, preference: null }),
  save_settings: () => ({ accentTheme: null, preference: null }),
  save_profile: () => 'ok',
  my_other_apps: () => [],
};

createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost');
  const send = (status: number, body?: unknown) => {
    response.writeHead(status, {
      'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*',
    });
    response.end(body === undefined ? '' : JSON.stringify(body));
  };
  if (request.method === 'OPTIONS') return send(200);
  let text = '';
  for await (const chunk of request) text += chunk;
  const body = text ? JSON.parse(text) : {};

  if (pathname === '/reset') {
    tables = {};
    rev = 0;
    return send(200, {});
  }
  if (pathname === '/auth/v1/token') {
    if ('password' in body && body.password !== 'correct horse') return send(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    return send(200, newSession());
  }
  if (pathname === '/auth/v1/user') return send(200, PERSON);
  if (pathname === '/auth/v1/logout') return send(204);
  const call = functions[pathname.replace('/rest/v1/rpc/', '')];
  if (call) return send(200, call());

  const name = pathname.match(/^\/rest\/v1\/(\w+)$/)?.[1];
  if (!name) return send(404, { code: 'PGRST202', message: `No ${pathname}` });
  const table = (tables[name] ??= new Map());
  if (request.method === 'POST') {
    for (const row of body as Row[]) table.set(row.id, { ...row, rev: ++rev });
    return send(201);
  }
  const after = Number(searchParams.get('rev')?.replace('gt.', '') ?? 0);
  return send(200, [...table.values()].filter((row) => row.rev > after).sort((a, b) => a.rev - b.rev));
}).listen(PORT);
