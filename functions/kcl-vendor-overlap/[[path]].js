import { requireBasic, withPrivateHeaders } from "./_auth.js";

const DATA_FILES = {
  "data/overlap.json": {
    key: "overlap.json",
    type: "application/json; charset=utf-8",
    binary: false,
  },
  "data/calendar.json": {
    key: "calendar.json",
    type: "application/json; charset=utf-8",
    binary: false,
  },
  "overlap.xlsx": {
    key: "overlap.xlsx",
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    binary: true,
  },
};

function notReady() {
  return withPrivateHeaders(
    new Response("Not ready", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  );
}

export async function onRequest(context) {
  const denied = requireBasic(context);
  if (denied) return denied;

  const parts = context.params.path;
  const path = Array.isArray(parts) ? parts.join("/") : String(parts || "");
  const dataFile = DATA_FILES[path];
  if (dataFile) {
    const store = context.env.KCL_VENDOR_DATA;
    if (!store) return notReady();
    const value = await store.get(
      dataFile.key,
      dataFile.binary ? "arrayBuffer" : "text"
    );
    if (value == null) return notReady();
    const headers = {
      "Content-Type": dataFile.type,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    };
    if (dataFile.binary) {
      headers["Content-Disposition"] =
        'attachment; filename="kcl-vendor-overlap.xlsx"';
    }
    return new Response(value, { status: 200, headers });
  }

  return withPrivateHeaders(await context.env.ASSETS.fetch(context.request));
}
