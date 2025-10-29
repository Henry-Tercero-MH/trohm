const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));
const API = process.env.API_URL || 'http://localhost:4000';

async function run(){
  try {
    console.log('Login as user1...');
    let r = await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'user1@example.com', password: 'password123' }) });
    const login = await r.json();
    const token = login.token;
    if (!token) { console.error('No token', login); process.exit(1); }
    console.log('Token ok');

  // locate user2 dynamically (IDs can change across runs)
  console.log('Resolving user2 id...');
  let ru = await fetch(`${API}/api/users`);
  const users = await ru.json();
  const user2 = users.find(u => u.username === 'user2');
  if (!user2) { console.error('user2 not found in users list', users); process.exit(1); }
  const u2id = user2.id;
  console.log('Resolved user2 id =', u2id);

  console.log(`Follow user ${u2id}:`);
  r = await fetch(`${API}/api/users/${u2id}/follow`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  console.log('Follow response:', await r.json());

  console.log(`Get followers of user ${u2id}:`);
  r = await fetch(`${API}/api/users/${u2id}/followers`);
  console.log(await r.json());

  console.log('Send message to user2:');
  r = await fetch(`${API}/api/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ recipientId: u2id, content: 'Hello from test script 2' }) });
  console.log('Message response:', await r.json());
  } catch (e) {
    console.error('Test error:', e);
    process.exit(1);
  }
}

run();
