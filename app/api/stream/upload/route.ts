import { requireAdmin } from "@/lib/server/requireAdmin";

/**
 * Starts a resumable (tus) upload straight from the admin's browser to Cloudflare Stream.
 * The browser's tus client POSTs here; we ask Cloudflare for a one-time upload URL and
 * hand it back in the Location header. The video bytes never pass through Vercel.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });

  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_STREAM_TOKEN?.trim().replace(/^Bearer\s+/i, "");
  if (!account || !token) {
    return Response.json({ error: "Cloudflare Stream isn't set up: add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_STREAM_TOKEN in Vercel." }, { status: 500 });
  }
  const length = request.headers.get("upload-length");
  if (!length) return Response.json({ error: "Missing Upload-Length" }, { status: 400 });

  const cf = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/stream?direct_user=true`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Tus-Resumable": "1.0.0",
      "Upload-Length": length,
      "Upload-Metadata": request.headers.get("upload-metadata") ?? "",
    },
  });
  const location = cf.headers.get("location");
  const uid = cf.headers.get("stream-media-id");
  if (!cf.ok || !location) {
    const text = await cf.text();
    return Response.json({ error: `Cloudflare refused the upload (${cf.status}): ${text.slice(0, 300)}` }, { status: 502 });
  }
  return new Response(null, {
    status: 201,
    headers: {
      Location: location,
      "stream-media-id": uid ?? "",
      "Access-Control-Expose-Headers": "Location, stream-media-id",
    },
  });
}
