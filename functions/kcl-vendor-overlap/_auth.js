const REALM = "KCL Vendor Overlap (private)";

export function unauthorized() {
  return new Response("Authentication required", {
    status: 401,
    headers: {
      "WWW-Authenticate": `Basic realm="${REALM}", charset="UTF-8"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

function safeEqual(leftText, rightText) {
  const encoder = new TextEncoder();
  const left = encoder.encode(leftText);
  const right = encoder.encode(rightText);
  const length = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let i = 0; i < length; i += 1) {
    diff |= (left[i] || 0) ^ (right[i] || 0);
  }
  return diff === 0;
}

function decodeBasic(header) {
  if (!header || !header.startsWith("Basic ")) return null;
  try {
    const binary = atob(header.slice(6).trim());
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    const index = decoded.indexOf(":");
    if (index < 0) return null;
    return {
      user: decoded.slice(0, index),
      pass: decoded.slice(index + 1),
    };
  } catch {
    return null;
  }
}

export function requireBasic(context) {
  const expectedUser = context.env.KCL_BASIC_USER;
  const expectedPass = context.env.KCL_BASIC_PASS;
  if (
    typeof expectedUser !== "string" ||
    typeof expectedPass !== "string" ||
    expectedPass.length === 0
  ) {
    return unauthorized();
  }
  const parsed = decodeBasic(context.request.headers.get("Authorization"));
  if (!parsed) return unauthorized();
  const userOk = safeEqual(parsed.user, expectedUser);
  const passOk = safeEqual(parsed.pass, expectedPass);
  if (!userOk || !passOk) return unauthorized();
  return null;
}

export function withPrivateHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("X-Robots-Tag", "noindex");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
