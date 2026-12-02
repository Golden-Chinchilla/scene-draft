import { DurableObject } from "cloudflare:workers";
import app from "./.open-next/worker.js";
import { durableStorageContext } from "./src/db/cloudflare-context.ts";

export class SceneDraftDatabase extends DurableObject {
  fetch(request) {
    return durableStorageContext.run(this.ctx.storage, () =>
      app.fetch(request, this.env, this.ctx)
    );
  }
}

const demoVideoPath = "/submission/scenedraft-demo.mp4";

async function serveDemoVideo(request, assets) {
  const range = request.method === "GET" && request.headers.get("Range");
  const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  const hasRange = Boolean(match && (match[1] || match[2]));
  const assetRequest = hasRange ? new Request(request.url) : request;
  const asset = await assets.fetch(assetRequest);
  if (!asset.ok) return asset;

  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  const validator = request.headers.get("If-Range");
  if (!hasRange || (validator && validator !== asset.headers.get("ETag"))) {
    return new Response(asset.body, { status: asset.status, headers });
  }

  const bytes = await asset.arrayBuffer();
  const size = bytes.byteLength;
  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  if (start >= size || end < start) {
    headers.set("Content-Range", `bytes */${size}`);
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }

  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), { status: 206, headers });
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === demoVideoPath) return serveDemoVideo(request, env.ASSETS);
    return env.SCENE_DRAFT_DB.getByName("scenedraft").fetch(request);
  },
};
