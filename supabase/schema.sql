-- CATtleship game log: one row per game, one row per guess.
-- Run this once in the Supabase SQL editor (Project > SQL Editor > New query > paste > Run).
-- Players' browsers can only call log_game(); nobody can read the tables with the public key.
-- You read the data in the Supabase dashboard (Table Editor or SQL Editor), which uses your own login.

create table if not exists public.games (
  id               bigint generated always as identity primary key,
  client_id        text not null unique,          -- random id made by the browser; stops a game being saved twice
  logged_at        timestamptz not null default now(),
  player           text not null,                 -- anonymous id per browser
  started_at       timestamptz,
  seconds          integer,
  mode             text check (mode in ('people', 'all')),
  puzzle           text,                          -- e.g. "#2071"
  answer           text not null,
  difficulty       text,
  result           text check (result in ('won', 'gave up', 'left unfinished')),
  probes           integer,
  hints            integer,
  categories_total integer,
  categories_found integer,                        -- found before the end of the game
  record_version   integer not null default 1
);

create table if not exists public.guesses (
  id                bigint generated always as identity primary key,
  game_id           bigint not null references public.games (id) on delete cascade,
  n                 integer not null,              -- order within the game, from 1
  guess             text not null,                 -- article title, or "Hint"
  result            text not null check (result in ('hit', 'splash', 'charted', 'miss', 'hint', 'sunk')),
  seconds_in        integer,                       -- seconds after the game started
  revealed          text,                          -- for a hint: the category it revealed
  new_hits          text[] not null default '{}',  -- answer categories this guess revealed
  new_words         text[] not null default '{}',  -- words this guess filled in
  hit_categories    text[] not null default '{}',  -- the guess's own categories the answer also has
  splash_categories text[] not null default '{}',  -- the guess's categories sharing a word with the answer's
  miss_categories   text[] not null default '{}',  -- the guess's categories sharing nothing
  profile           jsonb,                         -- People mode tiles: [{tile, result, note}]
  unique (game_id, n)
);

create index if not exists games_answer_idx on public.games (answer);
create index if not exists games_logged_at_idx on public.games (logged_at desc);
create index if not exists guesses_guess_idx on public.guesses (guess);

-- No policies: with row level security on, the public key can neither read nor write the tables directly.
alter table public.games enable row level security;
alter table public.guesses enable row level security;

-- The only way in: save one game record (the JSON the game builds) in one go.
create or replace function public.log_game(rec jsonb)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  gid bigint;
  e jsonb;
  txt constant text[] := '{}';
begin
  if rec is null or length(rec::text) > 200000 then
    raise exception 'missing or oversized record';
  end if;

  insert into games (client_id, player, started_at, seconds, mode, puzzle, answer, difficulty, result,
                     probes, hints, categories_total, categories_found, record_version)
  values (left(rec->>'id', 40), left(coalesce(rec->>'player', 'unknown'), 40), (rec->>'started')::timestamptz,
          (rec->>'seconds')::int, rec->>'mode', left(rec->>'puzzle', 20), left(rec->>'answer', 300),
          rec->>'difficulty', rec->>'result', (rec->>'probes')::int, (rec->>'hints')::int,
          (rec#>>'{categories,total}')::int, (rec#>>'{categories,found}')::int, coalesce((rec->>'v')::int, 1))
  on conflict (client_id) do nothing
  returning id into gid;

  if gid is null then
    return null;   -- already saved
  end if;

  for e in select value from jsonb_array_elements(coalesce(rec->'entries', '[]'::jsonb)) loop
    insert into guesses (game_id, n, guess, result, seconds_in, revealed, new_hits, new_words,
                         hit_categories, splash_categories, miss_categories, profile)
    values (gid, (e->>'n')::int, left(e->>'guess', 300), e->>'result', (e->>'at')::int, e->>'revealed',
            coalesce(array(select jsonb_array_elements_text(e->'newHits')), txt),
            coalesce(array(select jsonb_array_elements_text(e->'newWords')), txt),
            coalesce(array(select jsonb_array_elements_text(e->'hit')), txt),
            coalesce(array(select jsonb_array_elements_text(e->'splash')), txt),
            coalesce(array(select jsonb_array_elements_text(e->'miss')), txt),
            e->'profile');
  end loop;

  return gid;
end;
$$;

revoke all on function public.log_game(jsonb) from public;
grant execute on function public.log_game(jsonb) to anon, authenticated;

-- ---------- Views for finding examples (dashboard only; the public key cannot read them) ----------

-- Every category of every guess, one row each, with how it scored. Filter by answer, guess or category.
create or replace view public.guess_categories with (security_invoker = true) as
select g.id as game_id, g.logged_at, g.player, g.mode, g.answer, q.n, q.guess, c.category, c.status
from public.guesses q
join public.games g on g.id = q.game_id
cross join lateral (
  select unnest(q.hit_categories), 'hit' union all
  select unnest(q.splash_categories), 'splash' union all
  select unnest(q.miss_categories), 'miss'
) as c(category, status);

-- People mode profile tiles, one row per tile per guess (e.g. find every "Profession = miss").
create or replace view public.guess_profile with (security_invoker = true) as
select g.id as game_id, g.logged_at, g.answer, q.n, q.guess,
       t.v->>'tile' as tile, t.v->>'result' as result, t.v->>'note' as note
from public.guesses q
join public.games g on g.id = q.game_id
cross join lateral jsonb_array_elements(coalesce(q.profile, '[]'::jsonb)) as t(v);

-- How each answer plays: games, wins, guesses to win, how much of the board was found.
create or replace view public.answer_stats with (security_invoker = true) as
select answer, mode, count(*) as games,
       count(*) filter (where result = 'won') as won,
       count(*) filter (where result = 'gave up') as gave_up,
       round(avg(probes) filter (where result = 'won'), 1) as avg_probes_to_win,
       round(avg(100.0 * categories_found / nullif(categories_total, 0)), 0) as avg_pct_found
from public.games
group by answer, mode;

revoke all on public.guess_categories, public.guess_profile, public.answer_stats from anon, authenticated;
