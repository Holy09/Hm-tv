"use client";

import * as tus from "tus-js-client";
import { supabase } from "./supabase";

/** Uploads a poster/banner image to Supabase Storage and returns its public URL. */
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Pick an image file.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Images must be under 15 MB.");
  const ext = (file.name.split(".").pop() ?? "jpg").replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg";
  const path = `posters/${crypto.randomUUID()}.${ext}`;
  const sb = supabase();
  const { error } = await sb.storage.from("images").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return sb.storage.from("images").getPublicUrl(path).data.publicUrl;
}

export const streamUrls = (uid: string) => ({
  hls: `https://videodelivery.net/${uid}/manifest/video.m3u8`,
  thumbnail: `https://videodelivery.net/${uid}/thumbnails/thumbnail.jpg?time=10s&height=720`,
});

/**
 * Uploads a movie straight from the browser to Cloudflare Stream (resumable, any size
 * your Stream plan allows). Returns the Stream video id.
 */
export function uploadVideo(file: File, onProgress: (p: number) => void): { promise: Promise<string>; cancel: () => void } {
  let upload: tus.Upload | null = null;
  const promise = (async () => {
    if (!file.type.startsWith("video/")) throw new Error("Pick a video file (MP4 works best).");
    const { data } = await supabase().auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Please log in again.");
    const ourEndpoint = `${window.location.origin}/api/stream/upload`;
    let uid = "";
    await new Promise<void>((resolve, reject) => {
      upload = new tus.Upload(file, {
        endpoint: ourEndpoint,
        chunkSize: 50 * 1024 * 1024,
        retryDelays: [0, 3000, 5000, 10000, 20000],
        metadata: { name: file.name, filetype: file.type },
        onBeforeRequest: (req) => {
          if (req.getURL().startsWith(ourEndpoint)) req.setHeader("Authorization", `Bearer ${token}`);
        },
        onAfterResponse: (_req, res) => {
          const id = res.getHeader("stream-media-id");
          if (id) uid = id;
        },
        onProgress: (sent, total) => onProgress(total ? sent / total : 0),
        onError: (err) => {
          const body = (err as tus.DetailedError).originalResponse?.getBody?.();
          let msg = err.message;
          try {
            if (body) msg = JSON.parse(body).error ?? msg;
          } catch {}
          reject(new Error(msg));
        },
        onSuccess: () => resolve(),
      });
      upload.start();
    });
    if (!uid) throw new Error("Upload finished but Cloudflare didn't return a video id.");
    onProgress(1);
    return uid;
  })();
  return { promise, cancel: () => upload?.abort(true) };
}
