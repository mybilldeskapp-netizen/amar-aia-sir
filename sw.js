self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.mode !== 'navigate') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !['/', '/index.html'].includes(url.pathname)) return;

  event.respondWith(fetch(request).catch(() => new Response(
    'ইন্টারনেট সংযোগ নেই। সংযোগ ফিরে এলে পেজটি আবার খুলুন।',
    {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    }
  )));
});
