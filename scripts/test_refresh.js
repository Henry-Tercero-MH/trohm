const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));

const API = process.env.API_URL || 'http://localhost:4000';

async function login(email, password) {
  const res = await fetch(`${API}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  return { data };
}

async function getMe(token, cookie) {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}/api/auth/me`, { headers });
  return { status: res.status, body: await res.json() };
}

async function refresh(cookie) {
  // call refresh by sending refreshToken in body
  const res = await fetch(`${API}/api/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: cookie }) });
  return { status: res.status, body: await res.json() };
}

async function run() {
  console.log('Testing refresh flow against', API);
  // login
  const { data: loginData } = await login('user1@example.com', 'password123');
  console.log('Login response:', loginData);
  const token = loginData.token;
  if (!token) {
    console.error('Login did not return token'); process.exit(1);
  }

  // call /me with token (should succeed)
  let r = await getMe(token, setCookie);
  console.log('/api/auth/me with token =>', r.status, r.body);

  // simulate missing token: call /me without Authorization
  r = await getMe(null, null);
  console.log('/api/auth/me without token =>', r.status, r.body);

  if (r.status === 401) {
    // call refresh with cookie
    const refreshToken = loginData.refreshToken;
    const ref = await refresh(refreshToken);
    console.log('/api/auth/refresh =>', ref.status, ref.body);
    if (ref.body && ref.body.token) {
      const newToken = ref.body.token;
      // retry /me with new token
      const rr = await getMe(newToken, null);
      console.log('/api/auth/me after refresh =>', rr.status, rr.body);
    } else {
      console.error('Refresh failed');
    }
  }
}

run().catch(e => { console.error(e); process.exit(1); });
