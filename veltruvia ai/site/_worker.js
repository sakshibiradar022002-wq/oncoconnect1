/**
 * Entry point for the static site bundle.
 *
 * The site is plain HTML/CSS with one client-side script; it has no API and no
 * server state, so the Worker only hands every request to the asset store.
 * Unknown paths get the 404 page rather than index.html: the URLs are real
 * files (`/install.html`, `/changelog.html`) and a silent SPA fallback would
 * hide a broken link.
 */
export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status === 404) {
      const notFound = await env.ASSETS.fetch(new URL("/404.html", request.url));
      if (notFound.status !== 404) return notFound;
    }
    return response;
  },
};
