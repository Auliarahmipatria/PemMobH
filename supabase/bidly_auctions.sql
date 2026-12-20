-- Bidly shared auctions. Run once in the project's Supabase SQL Editor.
create sequence if not exists public.bidly_listing_ids start with 1000;

create table if not exists public.bidly_auctions (
  source text not null check (source in ('bidly', 'api')),
  product_id bigint not null default nextval('public.bidly_listing_ids'),
  id text generated always as (source || ':' || product_id::text) stored primary key,
  name text not null,
  price bigint not null check (price > 0 and price <= 9007199254740991),
  image text not null,
  category text not null,
  seller text not null,
  item_condition text not null,
  pickup_location jsonb,
  bidder_count integer not null default 0,
  created_at timestamptz not null default now(),
  ends_at timestamptz not null default (now() + interval '7 days'),
  last_bid_at timestamptz,
  last_bidder_id uuid
);

create table if not exists public.bidly_bids (
  id bigint generated always as identity primary key,
  auction_id text not null references public.bidly_auctions(id),
  bidder_id uuid not null,
  amount bigint not null check (amount > 0 and amount <= 9007199254740991),
  created_at timestamptz not null default now()
);

create index if not exists bidly_bids_auction_time_idx
  on public.bidly_bids (auction_id, created_at desc);

insert into public.bidly_auctions
  (source, product_id, name, price, image, category, seller, item_condition)
values
  ('bidly', 1, 'Vintage Denim Jacket', 275000, 'https://images.unsplash.com/photo-1525507119028-ed4c629a60a3', 'Fashion', 'Seller Verified', 'Good'),
  ('bidly', 2, 'iPhone Second', 2500000, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9', 'Electronics', 'Seller Verified', 'Used'),
  ('bidly', 3, 'Sneakers Limited', 450000, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff', 'Footwear', 'Seller Verified', 'Like New')
on conflict (id) do nothing;

-- Serialize simultaneous bids for the same auction and record the new price together.
create or replace function public.place_bidly_bid(
  p_auction_id text, p_amount bigint, p_bidder_id uuid
) returns public.bidly_auctions
language plpgsql
as $$
declare
  auction public.bidly_auctions;
  first_bid boolean;
  bid_time timestamptz;
begin
  select * into auction from public.bidly_auctions
    where id = p_auction_id for update;
  if not found then
    raise exception 'Lelang tidak ditemukan.';
  end if;
  if auction.ends_at <= clock_timestamp() then
    raise exception 'Lelang sudah berakhir.';
  end if;
  if p_bidder_id is null or p_amount is null or p_amount <= auction.price
     or p_amount > 9007199254740991 then
    raise exception 'Bid harus lebih tinggi dari harga terbaru.';
  end if;
  select not exists (
    select 1 from public.bidly_bids
    where auction_id = p_auction_id and bidder_id = p_bidder_id
  ) into first_bid;
  bid_time := clock_timestamp();
  insert into public.bidly_bids (auction_id, bidder_id, amount, created_at)
    values (p_auction_id, p_bidder_id, p_amount, bid_time);
  update public.bidly_auctions set
    price = p_amount,
    bidder_count = bidder_count + case when first_bid then 1 else 0 end,
    last_bid_at = bid_time,
    last_bidder_id = p_bidder_id
    where id = p_auction_id returning * into auction;
  return auction;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bidly_auctions'
  ) then
    alter publication supabase_realtime add table public.bidly_auctions;
  end if;
end;
$$;
