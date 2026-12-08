-- Digital Land Economy — storage buckets and object policies.
--
-- project-media     public read (listing screenshots and demo videos). Writes are
--                   limited to the owner's folder of a project they can edit.
-- project-evidence  PRIVATE. Ownership documents. Readable by the uploader and
--                   administrators only; served through short-lived signed URLs.
--
-- Object names are always "<user_id>/<project_id>/<random-file-name>".

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('project-media', 'project-media', true, 52428800,
   array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm']),
  ('project-evidence', 'project-evidence', false, 10485760,
   array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Media -----------------------------------------------------------------------
create policy "media: owners upload to editable projects"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'project-media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.project_is_editable(public.storage_path_project(name))
  );

create policy "media: owners read their files"
  on storage.objects for select to authenticated
  using (bucket_id = 'project-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "media: owners delete from editable projects"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'project-media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.project_is_editable(public.storage_path_project(name))
  );

-- Evidence (private) ------------------------------------------------------------
create policy "evidence: owners upload to editable projects"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'project-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.project_is_editable(public.storage_path_project(name))
  );

create policy "evidence: owners and admins read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'project-evidence'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

create policy "evidence: owners delete from editable projects"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'project-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.project_is_editable(public.storage_path_project(name))
  );
