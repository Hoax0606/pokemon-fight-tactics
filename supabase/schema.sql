-- 로그인에 쓰는 표와 권한. Supabase 의 SQL Editor 에 붙여 넣고 한 번 실행한다.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- src/account/account.ts 의 cleanNickname 과 같은 규칙
  nickname text not null check (nickname ~ '^[가-힣A-Za-z0-9]{2,12}$'),
  -- 단축키, 짜 둔 팀, 전적
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 16384)
);

-- 대소문자만 다른 이름도 겹친 것으로 본다. 이름을 바꾸면 src/account/client.ts 의 create 도 바꾼다.
create unique index profiles_nickname on public.profiles (lower(nickname));

alter table public.profiles enable row level security;

-- 로그인한 사람만, 자기 줄만. 닉네임은 만든 뒤 바꿀 수 없다.
revoke all on public.profiles from anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant update (data) on public.profiles to authenticated;

create policy "read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "create own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- 부른 사람 자신의 계정만 지운다. profiles 의 줄도 함께 지워진다.
create function public.delete_me() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = (select auth.uid()) $$;
revoke execute on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
