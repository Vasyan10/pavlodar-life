// Альтернативный адрес для Cloudflare Pages: тот же сервер и та же комната.
// Подключите сервисную привязку ONLINE к Worker pavlodar-life-online.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/health' && url.pathname !== '/plaza/pavlodar') {
      return new Response('Not found', { status: 404 });
    }
    if (!env.ONLINE) return new Response('Online service unavailable', { status: 503 });
    return env.ONLINE.fetch(request);
  }
};
