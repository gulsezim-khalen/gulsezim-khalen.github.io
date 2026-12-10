-- ============ Julie IELTS platform: schema ============
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'none' check (role in ('admin','student','none')),
  username text unique,
  full_name text not null default '',
  email text,
  avatar_url text,
  bio text default '',
  target_band numeric(2,1),
  current_band numeric(2,1),
  phone text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, role, username, full_name, email)
  values (new.id,
          coalesce(new.raw_app_meta_data->>'role','none'),
          new.raw_app_meta_data->>'username',
          coalesce(new.raw_user_meta_data->>'full_name',''),
          new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- non-admins cannot change their own role / username
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role; new.username := old.username; new.email := old.email;
  end if;
  return new;
end $$;
create trigger guard_profile before update on public.profiles
for each row execute function public.guard_profile();

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('Writing','Speaking','Listening','Reading')),
  title text not null,
  topic text default '',
  summary text default '',
  body text default '',            -- rich HTML: pre-class notes
  class_date timestamptz,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lesson_links (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  title text not null default '',
  url text not null,
  position int not null default 0
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  kind text not null check (kind in ('writing','questions','check')),
  title text not null,
  instructions text default '',   -- HTML
  questions jsonb not null default '[]'::jsonb, -- for kind=questions: ["q1","q2"]
  min_words int,
  position int not null default 0
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('pdf','image','url','pptx','xlsx','docx','other')),
  storage_path text,
  url text,
  size bigint,
  mime text,
  folder text default '',
  created_at timestamptz not null default now()
);

create table public.lesson_materials (
  lesson_id uuid references public.lessons(id) on delete cascade,
  material_id uuid references public.materials(id) on delete cascade,
  position int not null default 0,
  primary key (lesson_id, material_id)
);

create table public.lesson_access (
  student_id uuid references public.profiles(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);

create table public.material_access (
  student_id uuid references public.profiles(id) on delete cascade,
  material_id uuid references public.materials(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (student_id, material_id)
);

create table public.writing_docs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade, -- null = personal notebook
  title text not null default 'My writing',
  ydoc text,                       -- base64 Yjs state
  content_html text default '',
  word_count int default 0,
  status text not null default 'draft' check (status in ('draft','submitted','reviewed')),
  submitted_html text,
  submitted_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create unique index writing_docs_task_uniq on public.writing_docs(student_id, task_id) where task_id is not null;
create unique index writing_docs_personal_uniq on public.writing_docs(student_id) where task_id is null;

create table public.writing_reviews (
  doc_id uuid primary key references public.writing_docs(id) on delete cascade,
  band numeric(2,1) check (band >= 4.5 and band <= 9.0 and (band*2) = floor(band*2)),
  task_response numeric(2,1), coherence numeric(2,1), lexical numeric(2,1), grammar numeric(2,1),
  feedback text default '',
  reviewed_html text,
  published boolean not null default false,
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.task_answers (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null default '[]'::jsonb,
  done boolean not null default false,
  submitted_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(task_id, student_id)
);

create table public.answer_reviews (
  answer_id uuid primary key references public.task_answers(id) on delete cascade,
  feedback text default '',
  published boolean not null default false,
  updated_at timestamptz not null default now()
);

-- guard: students can only move a doc draft -> submitted and only while draft
create or replace function public.guard_doc() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then new.updated_at := now(); return new; end if;
  if old.student_id <> auth.uid() then raise exception 'not allowed'; end if;
  if old.status <> 'draft' then raise exception 'already submitted'; end if;
  if new.status not in ('draft','submitted') then new.status := 'draft'; end if;
  new.student_id := old.student_id; new.task_id := old.task_id;
  if new.status = 'submitted' then new.submitted_at := now(); new.submitted_html := new.content_html; end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guard_doc before update on public.writing_docs
for each row execute function public.guard_doc();

create or replace function public.guard_answer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then new.updated_at := now(); return new; end if;
  new.student_id := auth.uid();
  new.updated_at := now();
  return new;
end $$;
create trigger guard_answer before insert or update on public.task_answers
for each row execute function public.guard_answer();

-- helper: student may see lesson
create or replace function public.can_see_lesson(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists(select 1 from public.lesson_access a where a.lesson_id = l and a.student_id = auth.uid())
$$;
create or replace function public.can_see_material(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists(select 1 from public.material_access a where a.material_id = m and a.student_id = auth.uid())
$$;
create or replace function public.can_see_task(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists(select 1 from public.tasks x join public.lesson_access a on a.lesson_id = x.lesson_id
     where x.id = t and a.student_id = auth.uid())
$$;

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_links enable row level security;
alter table public.tasks enable row level security;
alter table public.materials enable row level security;
alter table public.lesson_materials enable row level security;
alter table public.lesson_access enable row level security;
alter table public.material_access enable row level security;
alter table public.writing_docs enable row level security;
alter table public.writing_reviews enable row level security;
alter table public.task_answers enable row level security;

create policy p_profiles_sel on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin() or role = 'admin');
create policy p_profiles_upd on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin());
create policy p_profiles_admin on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy p_admin_all_lessons on public.lessons for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_lessons_sel on public.lessons for select to authenticated using (public.can_see_lesson(id));

create policy p_admin_all_links on public.lesson_links for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_links_sel on public.lesson_links for select to authenticated using (public.can_see_lesson(lesson_id));

create policy p_admin_all_tasks on public.tasks for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_tasks_sel on public.tasks for select to authenticated using (public.can_see_lesson(lesson_id));

create policy p_admin_all_mat on public.materials for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_mat_sel on public.materials for select to authenticated using (public.can_see_material(id));

create policy p_admin_all_lm on public.lesson_materials for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_lm_sel on public.lesson_materials for select to authenticated
  using (public.can_see_lesson(lesson_id) and public.can_see_material(material_id));

create policy p_admin_all_la on public.lesson_access for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_la_sel on public.lesson_access for select to authenticated using (student_id = auth.uid());
create policy p_admin_all_ma on public.material_access for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_ma_sel on public.material_access for select to authenticated using (student_id = auth.uid());

create policy p_admin_all_docs on public.writing_docs for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_docs_sel on public.writing_docs for select to authenticated using (student_id = auth.uid());
create policy p_docs_ins on public.writing_docs for insert to authenticated
  with check (student_id = auth.uid() and status = 'draft' and (task_id is null or public.can_see_task(task_id)));
create policy p_docs_upd on public.writing_docs for update to authenticated
  using (student_id = auth.uid() and status = 'draft')
  with check (student_id = auth.uid() and status in ('draft','submitted'));

create policy p_admin_all_rev on public.writing_reviews for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_rev_sel on public.writing_reviews for select to authenticated
  using (published and exists(select 1 from public.writing_docs d where d.id = doc_id and d.student_id = auth.uid()));

create policy p_admin_all_ans on public.task_answers for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_ans_sel on public.task_answers for select to authenticated using (student_id = auth.uid());
create policy p_ans_ins on public.task_answers for insert to authenticated with check (student_id = auth.uid() and public.can_see_task(task_id));
create policy p_ans_upd on public.task_answers for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid() and public.can_see_task(task_id));

alter table public.answer_reviews enable row level security;
create policy p_admin_all_arev on public.answer_reviews for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy p_arev_sel on public.answer_reviews for select to authenticated
  using (published and exists(select 1 from public.task_answers t where t.id = answer_id and t.student_id = auth.uid()));

-- ============ Realtime: private broadcast channels for docs ============
create policy rt_docs_read on realtime.messages for select to authenticated using (
  realtime.topic() like 'doc:%' and exists(
    select 1 from public.writing_docs d where d.id::text = substr(realtime.topic(), 5)
      and (d.student_id = auth.uid() or public.is_admin())));
create policy rt_docs_write on realtime.messages for insert to authenticated with check (
  realtime.topic() like 'doc:%' and exists(
    select 1 from public.writing_docs d where d.id::text = substr(realtime.topic(), 5)
      and (d.student_id = auth.uid() or public.is_admin())));

-- ============ Storage ============
insert into storage.buckets(id, name, public, file_size_limit) values ('materials','materials', false, 52428800)
  on conflict (id) do nothing;
insert into storage.buckets(id, name, public, file_size_limit) values ('avatars','avatars', true, 5242880)
  on conflict (id) do nothing;

create policy st_mat_admin on storage.objects for all to authenticated
  using (bucket_id = 'materials' and public.is_admin()) with check (bucket_id = 'materials' and public.is_admin());
create policy st_mat_student on storage.objects for select to authenticated using (
  bucket_id = 'materials' and exists(select 1 from public.materials m
    where m.storage_path = name and public.can_see_material(m.id)));

create policy st_av_read on storage.objects for select using (bucket_id = 'avatars');
create policy st_av_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy st_av_upd on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy st_av_del on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============ Google Meet / Calendar (added later) ============
alter table public.lessons add column meet_url text default '';
alter table public.lessons add column duration_min int not null default 60 check (duration_min between 10 and 300);

-- ============ Later changes (applied as separate migrations) ============
-- fix: student file access policy must compare with storage.objects.name
drop policy if exists st_mat_student on storage.objects;
create policy st_mat_student on storage.objects for select to authenticated using (
  bucket_id = 'materials' and exists(select 1 from public.materials m
    where m.storage_path = storage.objects.name and public.can_see_material(m.id)));

-- calendar sessions per student + course weeks
create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  auto_link boolean not null default true,
  starts_at timestamptz not null,
  duration_min int not null default 60 check (duration_min between 10 and 300),
  meet_url text default '', note text default '',
  section text check (section in ('Writing','Speaking','Listening','Reading')), week int,
  created_at timestamptz not null default now()
);
alter table public.profiles add column course_weeks int check (course_weeks between 1 and 52);
alter table public.profiles add column course_start date;
alter table public.lesson_access add column week int;
alter table public.lesson_access add column due_at timestamptz;
-- + RLS policies p_admin_all_sessions / p_sessions_sel and triggers
--   session_grants_access (session with lesson opens it + its files, records week)
--   access_autolinks_session (opened Writing/Speaking lesson fills next free class of same section)
--   guard_profile also protects course_weeks, course_start, current_band
alter table public.class_sessions add column recording_url text default '';
alter table public.class_sessions add column completed boolean not null default false;
alter table public.lesson_access add column completed boolean not null default false;
-- task pictures (Writing Task 1 charts etc.)
alter table public.tasks add column images text[] not null default '{}';
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('task-images','task-images', false, 10485760, array['image/png','image/jpeg','image/webp','image/gif']) on conflict (id) do nothing;
create policy st_timg_admin on storage.objects for all to authenticated
  using (bucket_id = 'task-images' and public.is_admin()) with check (bucket_id = 'task-images' and public.is_admin());
create policy st_timg_student on storage.objects for select to authenticated using (
  bucket_id = 'task-images' and exists(select 1 from public.tasks t
    where storage.objects.name = any(t.images) and public.can_see_task(t.id)));
-- vocabulary per lesson + personal progress + vocab test task kind
create table public.vocab_items (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  word text not null, translation text not null default '', ipa text default '', example text default '',
  audio_uk text default '', audio_us text default '', position int not null default 0,
  created_at timestamptz not null default now());
create table public.vocab_progress (
  student_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.vocab_items(id) on delete cascade,
  known boolean not null default false, reviews int not null default 0, updated_at timestamptz not null default now(),
  primary key (student_id, item_id));
-- RLS: admin all; students read vocab of lessons they can see; students manage their own progress
alter table public.tasks drop constraint tasks_kind_check;
alter table public.tasks add constraint tasks_kind_check check (kind in ('writing','questions','check','vocab'));
