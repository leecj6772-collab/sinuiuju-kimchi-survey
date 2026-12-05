begin;

create table if not exists public.franchise_kimchi_survey_responses (
  id uuid primary key,
  region text not null check (region in ('서울','경기','인천','강원','충청','전라','경상')),
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and answers->>'region' is not distinct from region),
  created_at timestamptz not null default now()
);
alter table public.franchise_kimchi_survey_responses enable row level security;
revoke all on public.franchise_kimchi_survey_responses from public, anon, authenticated;
grant select, insert on public.franchise_kimchi_survey_responses to service_role;

create table if not exists public.franchise_kimchi_results_attempts (
  window_start timestamptz primary key,
  attempts integer not null
);
alter table public.franchise_kimchi_results_attempts enable row level security;
revoke all on public.franchise_kimchi_results_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.franchise_kimchi_results_attempts to service_role;

create or replace function public.franchise_kimchi_results_allow_attempt()
returns boolean language plpgsql set search_path = '' as $$
declare
  bucket timestamptz := date_bin('15 minutes', now(), '2000-01-01 00:00+00'::timestamptz);
  current_count integer;
begin
  delete from public.franchise_kimchi_results_attempts where window_start < bucket - interval '1 day';
  insert into public.franchise_kimchi_results_attempts as t (window_start, attempts)
    values (bucket, 1)
    on conflict (window_start) do update set attempts = t.attempts + 1
      where t.attempts < 12
    returning attempts into current_count;
  return coalesce(current_count <= 12, false);
end;
$$;
revoke all on function public.franchise_kimchi_results_allow_attempt() from public, anon, authenticated;
grant execute on function public.franchise_kimchi_results_allow_attempt() to service_role;

commit;
