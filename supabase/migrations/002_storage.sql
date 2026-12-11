insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
('pet-photos','pet-photos',true,5242880,array['image/jpeg','image/png','image/webp']),
('adoption-private','adoption-private',false,5242880,array['application/pdf','image/jpeg','image/png'])
on conflict(id) do nothing;
create policy adoption_upload on storage.objects for insert to authenticated with check(bucket_id in ('pet-photos','adoption-private') and (storage.foldername(name))[1]=auth.uid()::text);
create policy own_documents on storage.objects for select to authenticated using(bucket_id='adoption-private' and (storage.foldername(name))[1]=auth.uid()::text);
