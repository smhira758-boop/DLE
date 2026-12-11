import "server-only";
import { sniffType, stripImageMetadata } from "@/lib/security/file-signature";
import { mimeFromPath } from "@/lib/storage";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

const MISMATCH = "The file's contents do not match its type. Upload a real PNG, JPG, WebP, PDF, MP4 or WebM file.";
const UNVERIFIED = "We could not verify the upload. Please try again.";

/**
 * Checks an uploaded object's real type from its first bytes (not the browser's claim)
 * and, for images, removes EXIF/XMP metadata by replacing the object with a clean copy.
 * Returns an error message, or null when the file is fine. Runs with the member's own
 * session, so storage policies still decide what they may read and replace.
 */
export async function verifyAndSanitizeUpload(
  supabase: Client,
  bucket: string,
  path: string,
  allowed: readonly string[],
): Promise<string | null> {
  const expected = mimeFromPath(path);
  if (!expected || !allowed.includes(expected)) return MISMATCH;

  if (expected.startsWith("image/")) {
    const { data, error } = await supabase.storage.from(bucket).download(path);
    if (error || !data) return UNVERIFIED;
    const bytes = new Uint8Array(await data.arrayBuffer());
    const sniffed = sniffType(bytes);
    if (sniffed !== expected) return MISMATCH;
    const clean = stripImageMetadata(bytes, sniffed);
    if (clean !== bytes) {
      // No update policy on storage objects: replace by delete + insert at the same path.
      const removed = await supabase.storage.from(bucket).remove([path]);
      if (removed.error) return UNVERIFIED;
      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(path, clean, { contentType: sniffed, upsert: false, cacheControl: "3600" });
      if (uploadError) {
        console.error("[uploads] re-upload after stripping metadata failed", uploadError.message);
        return "We could not process that image. Please upload it again.";
      }
    }
    return null;
  }

  // Videos and PDFs: read only the first bytes.
  const { data: signed, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60);
  if (error || !signed?.signedUrl) return UNVERIFIED;
  try {
    const response = await fetch(signed.signedUrl, { headers: { Range: "bytes=0-63" }, cache: "no-store" });
    if (!response.ok) return UNVERIFIED;
    const head = new Uint8Array(await response.arrayBuffer()).subarray(0, 64);
    return sniffType(head) === expected ? null : MISMATCH;
  } catch {
    return UNVERIFIED;
  }
}
