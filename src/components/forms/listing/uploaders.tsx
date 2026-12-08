"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { FileText, ImagePlus, Lock, Star, Trash2, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { ReviewStatusBadge } from "@/components/ui/status-badge";
import { makeCover, registerEvidence, registerMedia, removeEvidence, removeMedia } from "@/app/actions/creator";
import { EVIDENCE_TYPE_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/format";
import {
  buildObjectPath,
  EVIDENCE_BUCKET,
  FILE_RULES,
  MAX_EVIDENCE_FILES,
  MAX_SCREENSHOTS,
  MEDIA_BUCKET,
  publicMediaUrl,
  validateFile,
} from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import type { ProjectEvidence, ProjectMedia } from "@/types/domain";

async function uploadToStorage(bucket: string, path: string, file: File) {
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false,
    cacheControl: "3600",
  });
  if (error) {
    if (/exceeded|too large|size/i.test(error.message)) throw new Error("That file is too large.");
    if (/mime|type/i.test(error.message)) throw new Error("That file type is not allowed.");
    if (/row-level security|unauthorized|403/i.test(error.message)) {
      throw new Error("You can only upload to listings you are editing.");
    }
    throw new Error("Upload failed. Check your connection and try again.");
  }
}

function useBusy() {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const run = (id: string, fn: () => Promise<{ ok: boolean; message?: string } | null>) => {
    setBusyId(id);
    startTransition(async () => {
      try {
        const r = await fn();
        if (r?.ok) toast.success(r.message ?? "Done");
        else toast.error(r?.message ?? "That did not work.");
      } catch {
        toast.error("We could not reach the server. Please try again.");
      } finally {
        setBusyId(null);
      }
    });
  };
  return { busyId, run };
}

// ---------------------------------------------------------------------------
// Screenshots and demo video
// ---------------------------------------------------------------------------
export function MediaManager({ projectId, userId, media }: { projectId: string; userId: string; media: ProjectMedia[] }) {
  const images = media.filter((m) => m.media_type === "image");
  const video = media.find((m) => m.media_type === "video");
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const { busyId, run } = useBusy();

  async function handleFiles(files: FileList | null, kind: "image" | "video") {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, kind === "image" ? Math.max(0, MAX_SCREENSHOTS - images.length) : 1);
    if (!list.length) {
      toast.error(`You can add up to ${MAX_SCREENSHOTS} screenshots.`);
      return;
    }
    for (const [i, file] of list.entries()) {
      const problem = validateFile(kind, file);
      if (problem) {
        toast.error(`${file.name}: ${problem}`);
        continue;
      }
      setUploading(list.length > 1 ? `Uploading ${i + 1} of ${list.length}…` : "Uploading…");
      const path = buildObjectPath(userId, projectId, file.type);
      try {
        await uploadToStorage(MEDIA_BUCKET, path, file);
        const result = await registerMedia(projectId, path, kind);
        if (!result?.ok) toast.error(result?.message ?? "Could not save the file.");
        else toast.success(result.message);
      } catch (e) {
        toast.error(`${file.name}: ${(e as Error).message}`);
      }
    }
    setUploading(null);
    if (imageInput.current) imageInput.current.value = "";
    if (videoInput.current) videoInput.current.value = "";
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="screens-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="screens-title" className="text-sm font-medium text-ink">
              Screenshots <span className="font-normal text-muted">({images.length} of {MAX_SCREENSHOTS})</span>
            </h3>
            <p className="mt-0.5 text-[13px] text-muted">Real screenshots of the product. {FILE_RULES.image.label}. The first is the cover.</p>
          </div>
          <input
            ref={imageInput}
            type="file"
            accept={FILE_RULES.image.mime.join(",")}
            multiple
            className="sr-only"
            id="screenshot-input"
            onChange={(e) => handleFiles(e.target.files, "image")}
            disabled={Boolean(uploading)}
          />
          <Button
            variant="secondary"
            size="sm"
            icon={<ImagePlus />}
            pending={Boolean(uploading)}
            onClick={() => imageInput.current?.click()}
            disabled={images.length >= MAX_SCREENSHOTS}
          >
            {uploading ?? "Add screenshots"}
          </Button>
        </div>

        {images.length ? (
          <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            {images.map((img, i) => (
              <li key={img.id} className="group relative overflow-hidden rounded-[12px] border border-line bg-mist">
                <div className="relative aspect-[16/10]">
                  <Image
                    src={publicMediaUrl(img.file_path) ?? ""}
                    alt={`Screenshot ${i + 1}`}
                    fill
                    sizes="240px"
                    className="object-cover object-top"
                    unoptimized={!process.env.NEXT_PUBLIC_SUPABASE_URL}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-line bg-surface px-2.5 py-1.5">
                  {i === 0 ? (
                    <span className="text-xs font-medium text-amalfi">Cover</span>
                  ) : (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink disabled:opacity-50"
                      disabled={busyId === img.id}
                      onClick={() => run(img.id, () => makeCover(projectId, img.id))}
                    >
                      <Star className="size-3.5" /> Make cover
                    </button>
                  )}
                  <button
                    type="button"
                    className="inline-flex size-7 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                    aria-label={`Remove screenshot ${i + 1}`}
                    disabled={busyId === img.id}
                    onClick={() => run(img.id, () => removeMedia(projectId, img.id))}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <button
            type="button"
            onClick={() => imageInput.current?.click()}
            className="mt-4 flex w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-line-strong bg-surface px-6 py-10 text-sm text-muted transition-colors hover:border-amalfi hover:text-ink"
          >
            <Upload className="size-5" />
            Select screenshots to upload
          </button>
        )}
      </section>

      <section aria-labelledby="video-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="video-title" className="text-sm font-medium text-ink">
              Demo video <span className="font-normal text-muted">(optional if you provide a demo URL)</span>
            </h3>
            <p className="mt-0.5 text-[13px] text-muted">A short walkthrough of the product working. {FILE_RULES.video.label}.</p>
          </div>
          {!video ? (
            <>
              <input
                ref={videoInput}
                type="file"
                accept={FILE_RULES.video.mime.join(",")}
                className="sr-only"
                id="video-input"
                onChange={(e) => handleFiles(e.target.files, "video")}
                disabled={Boolean(uploading)}
              />
              <Button variant="secondary" size="sm" icon={<Video />} pending={Boolean(uploading)} onClick={() => videoInput.current?.click()}>
                Upload video
              </Button>
            </>
          ) : null}
        </div>
        {video ? (
          <div className="mt-4 flex items-center gap-3 rounded-[12px] border border-line bg-surface p-3">
            <Video className="size-5 text-muted" />
            <span className="flex-1 truncate text-sm text-ink">Demo video uploaded</span>
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 />}
              pending={busyId === video.id}
              onClick={() => run(video.id, () => removeMedia(projectId, video.id))}
            >
              Remove
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Private ownership evidence
// ---------------------------------------------------------------------------
export function EvidenceManager({ projectId, userId, evidence }: { projectId: string; userId: string; evidence: ProjectEvidence[] }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { busyId, run } = useBusy();
  const full = evidence.length >= MAX_EVIDENCE_FILES;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploading) return;
    const form = e.currentTarget;
    const file = fileInput.current?.files?.[0];
    const fd = new FormData(form);
    const nextErrors: Record<string, string> = {};
    if (!fd.get("evidence_type")) nextErrors.evidence_type = "Choose the type of evidence";
    if (!file) nextErrors.file = "Choose a file to upload";
    else {
      const problem = validateFile("evidence", file);
      if (problem) nextErrors.file = problem;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !file) return;

    setUploading(true);
    const path = buildObjectPath(userId, projectId, file.type);
    try {
      await uploadToStorage(EVIDENCE_BUCKET, path, file);
      const result = await registerEvidence(projectId, path, file.name, fd);
      if (result?.ok) {
        toast.success(result.message);
        form.reset();
        setFileName(null);
      } else {
        setErrors(result?.fieldErrors ?? {});
        toast.error(result?.message ?? "Could not save the evidence.");
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-3 rounded-[12px] border border-line bg-surface px-4 py-3.5 text-sm leading-relaxed text-ink-soft">
        <Lock className="mt-0.5 size-4 shrink-0 text-amalfi" />
        <p>
          Evidence is stored privately. Only you and the review team can open it; it is never shown on your listing. Upload
          something that shows you control the product, such as a registrar record, hosting dashboard or repository
          settings page. <span className="font-medium text-ink">Do not upload identity documents, passwords or payment card details.</span>{" "}
          Redact anything sensitive.
        </p>
      </div>

      {evidence.length ? (
        <ul className="divide-y divide-line rounded-[12px] border border-line bg-surface">
          {evidence.map((ev) => (
            <li key={ev.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <FileText className="size-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{ev.file_name}</p>
                <p className="text-xs text-muted">
                  {EVIDENCE_TYPE_LABELS[ev.evidence_type]} · Uploaded {formatDate(ev.created_at)}
                </p>
                {ev.review_note ? <p className="mt-1 text-xs text-ink-soft">Reviewer note: {ev.review_note}</p> : null}
              </div>
              <ReviewStatusBadge status={ev.review_status} />
              {ev.review_status === "pending" ? (
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                  aria-label={`Remove ${ev.file_name}`}
                  disabled={busyId === ev.id}
                  onClick={() => run(ev.id, () => removeEvidence(projectId, ev.id))}
                >
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {full ? (
        <p className="text-sm text-muted">You have added the maximum of {MAX_EVIDENCE_FILES} files.</p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5 rounded-[14px] border border-line bg-mist/40 p-5" noValidate>
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="evidence_type" label="Type of evidence" error={errors.evidence_type}>
              <Select id="evidence_type" name="evidence_type" defaultValue="" error={errors.evidence_type}>
                <option value="" disabled>
                  Choose a type
                </option>
                {Object.entries(EVIDENCE_TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="evidence-file" label="File" error={errors.file} hint={FILE_RULES.evidence.label}>
              <div className="flex items-center gap-3">
                <input
                  ref={fileInput}
                  id="evidence-file"
                  type="file"
                  accept={FILE_RULES.evidence.mime.join(",")}
                  className="sr-only"
                  onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
                />
                <Button variant="secondary" size="sm" icon={<Upload />} onClick={() => fileInput.current?.click()}>
                  Choose file
                </Button>
                <span className="min-w-0 truncate text-sm text-muted">{fileName ?? "No file selected"}</span>
              </div>
            </Field>
          </div>
          <Field id="evidence-description" label="What does this show?" optional>
            <Textarea
              id="evidence-description"
              name="description"
              rows={2}
              maxLength={1000}
              placeholder="e.g. Registrar account page showing the domain registered to me."
            />
          </Field>
          <Button type="submit" variant="brand" size="sm" pending={uploading} icon={<Lock />}>
            Upload privately
          </Button>
        </form>
      )}
    </div>
  );
}
