-- 아이디와 비밀번호 가입에 쓰는 규칙. schema.sql 다음에 SQL Editor 에서 한 번 실행한다.
--
-- 이메일 확인을 끄므로 남의 이메일 주소로도 가입할 수 있다. 그대로 두면 그 주소의 주인이 Google로
-- 로그인할 때 먼저 만든 계정에 합쳐져, 먼저 만든 사람이 남의 계정에 들어갈 수 있다.
-- 그래서 비밀번호 가입은 받을 사람이 없는 주소(아이디@id.pft.invalid)만 받고, 주소는 바꾸지 못하게 한다.

create function public.check_login() returns trigger
  language plpgsql set search_path = ''
  as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'email cannot be changed';
  end if;
  -- src/account/account.ts 의 cleanId, client.ts 의 주소와 같은 규칙
  if new.raw_app_meta_data ->> 'provider' is distinct from 'google'
     and coalesce(new.email, '') !~ '^[a-z0-9_]{4,16}@id\.pft\.invalid$' then
    raise exception 'login id is not allowed';
  end if;
  return new;
end $$;
revoke execute on function public.check_login() from public, anon, authenticated;

create trigger check_login_insert before insert on auth.users
  for each row execute function public.check_login();
create trigger check_login_email before update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.check_login();
