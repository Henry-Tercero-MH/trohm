const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));

const API = process.env.API_URL || 'http://localhost:4000';

async function login(email, password) {
  const res = await fetch(`${API}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
  });
  return res.json();
}

async function getPosts(token) {
  const res = await fetch(`${API}/api/posts`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return res.json();
}

async function createPost(token, content) {
  const res = await fetch(`${API}/api/posts`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ content }) });
  return res.json();
}

async function likePost(token, postId) {
  const res = await fetch(`${API}/api/posts/${postId}/like`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  return res.json();
}

async function commentPost(token, postId, content) {
  const res = await fetch(`${API}/api/posts/${postId}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ content }) });
  return res.json();
}

async function run() {
  console.log('Running smoke tests against', API);
  // login as user1
  const loginRes = await login('user1@example.com', 'password123');
  if (!loginRes.token) {
    console.error('Login failed', loginRes); process.exit(1);
  }
  const token = loginRes.token;
  console.log('Logged in as user1, token obtained (len):', token.length);

  const posts = await getPosts();
  console.log('Got posts count:', posts.length || 0);

  const newPost = await createPost(token, 'Smoke test post from script');
  console.log('Created post:', newPost.id || newPost);

  const like = await likePost(token, posts[0]?.id || newPost.id);
  console.log('Like response:', like);

  const comment = await commentPost(token, posts[0]?.id || newPost.id, 'Smoke test comment');
  console.log('Comment created:', comment.id || comment);

  console.log('Smoke tests finished.');
}

run().catch((e) => { console.error(e); process.exit(1); });
