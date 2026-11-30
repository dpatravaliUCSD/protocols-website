const encoder = new TextEncoder();

function deny(status = 401) {
  return new Response("Authentication required.", {
    status,
    headers: {
      "WWW-Authenticate": 'Basic realm="Protocols", charset="UTF-8"',
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request, env) {
    // Keep the site inaccessible if the password is missing.
    if (!env.SITE_PASSWORD) return deny(503);

    const authorization = request.headers.get("Authorization") || "";
    const match = authorization.match(/^Basic\s+(\S+)$/i);
    if (!match) return deny();

    let supplied;
    try {
      supplied = Uint8Array.from(atob(match[1]), c => c.charCodeAt(0));
    } catch {
      return deny();
    }

    // Everyone uses the username "Goldrath Lab".
    const expected = encoder.encode(`Goldrath Lab:${env.SITE_PASSWORD}`);
    const [actualHash, expectedHash] = await Promise.all([
      crypto.subtle.digest("SHA-256", supplied),
      crypto.subtle.digest("SHA-256", expected),
    ]);

    if (!crypto.subtle.timingSafeEqual(actualHash, expectedHash)) {
      return deny();
    }

    const asset = await env.ASSETS.fetch(request);
    const response = new Response(asset.body, asset);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  },
};
