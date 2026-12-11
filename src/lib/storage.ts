export const MEDIA_BUCKET = "project-media";
export const EVIDENCE_BUCKET = "project-evidence";

export const FILE_RULES = {
  image: {
    mime: ["image/png", "image/jpeg", "image/webp"],
    maxBytes: 5 * 1024 * 1024,
    label: "PNG, JPG or WebP, up to 5 MB",
  },
  video: {
    mime: ["video/mp4", "video/webm"],
    maxBytes: 50 * 1024 * 1024,
    label: "MP4 or WebM, up to 50 MB",
  },
  evidence: {
    mime: ["application/pdf", "image/png", "image/jpeg", "image/webp"],
    maxBytes: 10 * 1024 * 1024,
    label: "PDF, PNG, JPG or WebP, up to 10 MB",
  },
} as const;

export type FileKind = keyof typeof FILE_RULES;

export const MAX_SCREENSHOTS = 8;
export const MAX_VIDEOS = 1;
export const MAX_EVIDENCE_FILES = 5;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "application/pdf": "pdf",
};

export function validateFile(kind: FileKind, file: { type: string; size: number }): string | null {
  const rule = FILE_RULES[kind];
  if (!(rule.mime as readonly string[]).includes(file.type)) return `Unsupported file type. Use ${rule.label}.`;
  if (file.size > rule.maxBytes) return `File is too large. Use ${rule.label}.`;
  if (file.size === 0) return "File is empty.";
  return null;
}

/** "<user_id>/<project_id>/<uuid>.<ext>" — the shape storage policies expect. */
export function buildObjectPath(userId: string, projectId: string, mime: string) {
  const ext = EXTENSIONS[mime] ?? "bin";
  return `${userId}/${projectId}/${crypto.randomUUID()}.${ext}`;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const OBJECT_PATH = new RegExp(`^(${UUID})/(${UUID})/(${UUID})\\.(png|jpg|webp|mp4|webm|pdf)$`, "i");

export function parseObjectPath(path: string) {
  const match = OBJECT_PATH.exec(path);
  if (!match) return null;
  return { userId: match[1]!.toLowerCase(), projectId: match[2]!.toLowerCase(), fileName: `${match[3]}.${match[4]}` };
}

export function publicMediaUrl(path: string | null | undefined) {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${MEDIA_BUCKET}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

/** The MIME type implied by an object path's extension (the path is built by buildObjectPath). */
export function mimeFromPath(path: string): string | null {
  const ext = path.split(".").pop()?.toLowerCase();
  const entry = Object.entries(EXTENSIONS).find(([, e]) => e === ext);
  return entry ? entry[0] : null;
}
