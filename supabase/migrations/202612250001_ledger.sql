begin;

create domain public.positive_paise as integer check (value between 1 and 1000000000);
create domain public.ledger_date as date check (value between date '1900-01-01' and date '2100-12-31');
create type public.payment_method as enum ('Cash', 'UPI', 'Debit Card', 'Credit Card', 'Other');
create type public.recurrence_period as enum ('day', 'week', 'month');

create table public.profiles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (length(display_name) <= 80)
);
create table public.user_settings (
  owner_id uuid primary key references public.profiles on delete cascade,
  opening_paise integer not null default 0 check (opening_paise between -1000000000 and 1000000000),
  reminder_time time without time zone
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  icon text not null check (icon in ('food','transport','home','groceries','shopping','medical','entertainment','phone','utilities','other','coffee','book','work','heart')),
  unique (owner_id, id)
);
create unique index category_name_per_owner on public.categories(owner_id, lower(name));

create table public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  amount_paise public.positive_paise not null,
  category_id uuid not null,
  payment_method public.payment_method not null,
  starts_on public.ledger_date not null,
  ends_on public.ledger_date check (ends_on >= starts_on),
  period public.recurrence_period not null,
  interval_count integer not null check (interval_count between 1 and 365),
  enabled boolean not null default true,
  unique (owner_id, id),
  foreign key (owner_id, category_id) references public.categories(owner_id, id)
);
create table public.recurring_expense_occurrences (
  owner_id uuid not null,
  recurring_id uuid not null,
  occurs_on public.ledger_date not null,
  primary key (owner_id, recurring_id, occurs_on),
  foreign key (owner_id, recurring_id) references public.recurring_expenses(owner_id, id) on delete cascade
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  amount_paise public.positive_paise not null,
  category_id uuid not null,
  spent_on public.ledger_date not null,
  spent_at time without time zone not null,
  payment_method public.payment_method not null,
  notes text not null default '' check (length(notes) <= 1000),
  request_id uuid not null default gen_random_uuid(),
  recurring_id uuid,
  occurs_on public.ledger_date,
  generated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  unique (owner_id, request_id),
  unique (owner_id, recurring_id, occurs_on),
  foreign key (owner_id, category_id) references public.categories(owner_id, id),
  foreign key (owner_id, recurring_id, occurs_on)
    references public.recurring_expense_occurrences(owner_id, recurring_id, occurs_on)
    on delete set null (recurring_id, occurs_on),
  check ((recurring_id is null) = (occurs_on is null))
);
create index expenses_owner_date on public.expenses(owner_id, spent_on desc, spent_at desc, id);
create index expenses_owner_category on public.expenses(owner_id, category_id);
create table public.income_transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  amount_paise public.positive_paise not null,
  source text not null check (length(trim(source)) between 1 and 100),
  received_on public.ledger_date not null,
  notes text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now()
);
create index income_owner_date on public.income_transactions(owner_id, received_on desc, id);
create table public.budgets (
  owner_id uuid not null references public.profiles on delete cascade,
  month public.ledger_date not null check (extract(day from month) = 1),
  amount_paise public.positive_paise not null,
  primary key (owner_id, month)
);
create table public.category_budgets (
  owner_id uuid not null,
  month public.ledger_date not null,
  category_id uuid not null,
  amount_paise public.positive_paise not null,
  primary key (owner_id, month, category_id),
  foreign key (owner_id, month) references public.budgets(owner_id, month) on delete cascade,
  foreign key (owner_id, category_id) references public.categories(owner_id, id) on delete cascade
);
create table public.expense_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  amount_paise public.positive_paise not null,
  category_id uuid not null,
  payment_method public.payment_method not null,
  position integer not null default 0 check (position between 0 and 100000),
  foreign key (owner_id, category_id) references public.categories(owner_id, id)
);
create index templates_owner_position on public.expense_templates(owner_id, position, id);
create table public.receipts (
  owner_id uuid not null,
  expense_id uuid not null,
  object_path text not null unique,
  filename text not null check (length(filename) between 1 and 180),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  primary key (owner_id, expense_id),
  foreign key (owner_id, expense_id) references public.expenses(owner_id, id) on delete cascade,
  check (split_part(object_path, '/', 1) = owner_id::text),
  check (split_part(object_path, '/', 2) = expense_id::text)
);
create table public.viewer_tokens (
  owner_id uuid primary key references public.profiles on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create table public.rate_limits (
  bucket text primary key,
  hits integer not null,
  expires_at timestamptz not null
);
create index rate_limits_expiry on public.rate_limits(expires_at);

do $$
declare item text;
begin
  foreach item in array array['profiles','user_settings','categories','expenses','income_transactions','budgets',
    'category_budgets','recurring_expenses','expense_templates','receipts','recurring_expense_occurrences','viewer_tokens','rate_limits']
  loop
    execute format('alter table public.%I enable row level security', item);
    execute format('revoke all on public.%I from public, anon, authenticated', item);
    execute format('grant select, insert, update, delete on public.%I to service_role', item);
  end loop;
  foreach item in array array['profiles','user_settings','categories','expenses','income_transactions','budgets',
    'category_budgets','recurring_expenses','expense_templates','receipts']
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', item);
    execute format('create policy owner_records on public.%I for all to authenticated using
      (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', item);
  end loop;
  revoke insert, delete on public.profiles, public.user_settings from authenticated;
  grant select on public.recurring_expense_occurrences to authenticated;
  create policy owner_occurrences on public.recurring_expense_occurrences for select to authenticated
    using (owner_id = (select auth.uid()));
end $$;

create function public.set_expense_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger expense_updated before update on public.expenses
  for each row execute function public.set_expense_updated_at();

create function public.provision_ledger(p_owner uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.profiles(owner_id) values(p_owner) on conflict do nothing;
  if found then
    insert into public.user_settings(owner_id) values(p_owner);
    insert into public.categories(owner_id, name, icon)
    select p_owner, name, icon from (values
      ('Food','food'), ('Transport','transport'), ('Accommodation','home'), ('Groceries','groceries'),
      ('Shopping','shopping'), ('Medical','medical'), ('Entertainment','entertainment'),
      ('Mobile Recharge','phone'), ('Utilities','utilities'), ('Others','other')
    ) as defaults(name, icon);
  end if;
end;
$$;
revoke all on function public.provision_ledger(uuid) from public, anon, authenticated;
grant execute on function public.provision_ledger(uuid) to service_role;

create function public.hit_rate_limit(p_bucket text, p_limit integer, p_window integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare hit_count integer;
declare current_time_value timestamptz := clock_timestamp();
begin
  insert into public.rate_limits(bucket, hits, expires_at)
  values (p_bucket, 1, current_time_value + make_interval(secs => p_window))
  on conflict (bucket) do update set
    hits = case when public.rate_limits.expires_at <= current_time_value then 1
      else least(public.rate_limits.hits + 1, p_limit + 1) end,
    expires_at = case when public.rate_limits.expires_at <= current_time_value then excluded.expires_at
      else public.rate_limits.expires_at end
  returning hits into hit_count;
  if hit_count = 1 then
    delete from public.rate_limits where expires_at < current_time_value;
  end if;
  return hit_count <= p_limit;
end;
$$;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

create function public.reconcile_recurring(p_owner uuid)
returns integer language sql security invoker set search_path = '' as $$
  with dated_rules as (
    select r.*, least((now() at time zone 'Asia/Kolkata')::date, coalesce(r.ends_on, '2100-12-31'::date)) as through
    from public.recurring_expenses r where r.owner_id = p_owner and r.enabled
  ), due as (
    select r.id, (r.starts_on + (step.n * r.interval_count *
      case when r.period = 'week' then 7 else 1 end))::date as day
    from dated_rules r cross join lateral generate_series(0,
      floor((r.through - r.starts_on)::numeric / (r.interval_count * case when r.period = 'week' then 7 else 1 end))::integer) step(n)
    where r.period <> 'month' and r.through >= r.starts_on
    union all
    select r.id, (r.starts_on + make_interval(months => step.n * r.interval_count))::date
    from dated_rules r cross join lateral generate_series(0,
      ((extract(year from r.through)::integer - extract(year from r.starts_on)::integer) * 12 +
        extract(month from r.through)::integer - extract(month from r.starts_on)::integer) / r.interval_count) step(n)
    where r.period = 'month' and r.through >= r.starts_on
      and (r.starts_on + make_interval(months => step.n * r.interval_count))::date <= r.through
  ), inserted as (
    insert into public.recurring_expense_occurrences(owner_id, recurring_id, occurs_on)
    select p_owner, id, day from due order by id, day on conflict do nothing
    returning recurring_id, occurs_on
  ), ranked_due as (
    select i.recurring_id, i.occurs_on, r.name, r.amount_paise, r.category_id, r.payment_method,
      row_number() over (partition by i.occurs_on, lower(r.name), r.amount_paise, r.category_id, r.payment_method order by i.recurring_id) as match_number
    from inserted i join dated_rules r on r.id = i.recurring_id
  ), ranked_manual as (
    select e.id, e.spent_on, e.name, e.amount_paise, e.category_id, e.payment_method,
      row_number() over (partition by e.spent_on, lower(e.name), e.amount_paise, e.category_id, e.payment_method order by e.created_at, e.id) as match_number
    from public.expenses e
    where e.owner_id = p_owner and e.recurring_id is null and not e.generated
      and exists (select 1 from inserted i where i.occurs_on = e.spent_on)
  ), matched as (
    update public.expenses e set recurring_id = i.recurring_id, occurs_on = i.occurs_on
    from ranked_due i join ranked_manual m on (m.spent_on, lower(m.name), m.amount_paise, m.category_id, m.payment_method, m.match_number)
      = (i.occurs_on, lower(i.name), i.amount_paise, i.category_id, i.payment_method, i.match_number)
    where e.owner_id = p_owner and e.id = m.id and e.recurring_id is null
      and (e.spent_on, lower(e.name), e.amount_paise, e.category_id, e.payment_method)
        = (i.occurs_on, lower(i.name), i.amount_paise, i.category_id, i.payment_method)
    returning e.recurring_id, e.occurs_on
  ), recorded as (
    insert into public.expenses(owner_id, name, amount_paise, category_id, spent_on, spent_at,
      payment_method, recurring_id, occurs_on, generated)
    select p_owner, i.name, i.amount_paise, i.category_id, i.occurs_on, '00:00',
      i.payment_method, i.recurring_id, i.occurs_on, true
    from ranked_due i left join matched m on m.recurring_id = i.recurring_id and m.occurs_on = i.occurs_on
    where m.recurring_id is null
    returning id
  )
  select count(*)::integer from recorded;
$$;
revoke all on function public.reconcile_recurring(uuid) from public, anon, authenticated;
grant execute on function public.reconcile_recurring(uuid) to service_role;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 4000000,
  array['image/jpeg','image/png','image/webp','application/pdf']);

commit;
