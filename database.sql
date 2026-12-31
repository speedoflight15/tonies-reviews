-- Run this once in Supabase: SQL Editor > paste > Run.
-- Visitors can send in reviews and read approved ones. They can't approve, change or delete any.

create type public.review_status as enum ('pending', 'approved', 'rejected');

create table public.reviews (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  status public.review_status not null default 'pending',
  name text not null check (char_length(btrim(name)) between 1 and 100),
  type text not null check (type in ('Stories', 'Songs', 'Learning', 'Creative', 'Other')),
  rating smallint not null check (rating between 1 and 5),
  min_age smallint not null check (min_age between 1 and 12),
  review text not null check (char_length(btrim(review)) between 20 and 2000),
  good text check (char_length(good) <= 200),
  less_good text check (char_length(less_good) <= 200),
  author text check (char_length(author) <= 40)
);

alter table public.reviews enable row level security;

revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to anon;
grant insert (name, type, rating, min_age, review, good, less_good, author)
  on public.reviews to anon;

create policy "Anyone can read approved reviews"
  on public.reviews for select to anon
  using (status = 'approved');

create policy "Anyone can send in a review for approval"
  on public.reviews for insert to anon
  with check (status = 'pending');
