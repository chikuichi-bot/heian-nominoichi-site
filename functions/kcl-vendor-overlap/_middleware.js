import { requireBasic, withPrivateHeaders } from "./_auth.js";

export async function onRequest(context) {
  const denied = requireBasic(context);
  if (denied) return denied;
  return withPrivateHeaders(await context.next());
}
