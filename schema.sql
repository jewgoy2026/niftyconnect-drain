-- NiftyConnect drain monitor — Supabase schema
create table if not exists drain_hits (
  id bigint generated always as identity primary key,
  block_num bigint not null,
  tx_hash text not null,
  victim text,
  bearer text,
  nft_contract text,
  token_id text,
  matched_at timestamptz default now(),
  unique (tx_hash, token_id, nft_contract)
);
create table if not exists monitor_state (
  id int primary key default 1,
  last_block bigint not null default 0,
  updated_at timestamptz default now()
);
insert into monitor_state (id, last_block) values (1, 26631785)
  on conflict (id) do nothing;

create table if not exists bearers (
  address text primary key,
  label text,
  role text default 'bearer',
  note text,
  created_at timestamptz default now()
);
insert into bearers (address, label, role, note) values
  ('0x23286278B36A57fD3F4E565b36Bf6925C8344168','nossa wallet (bearer atual)','bearer','receptora dos NFTs que a gente drenar'),
  ('0xaD1aa6b6c16Bd45e45953EA3cD9F27fEF7Aad054','coletora onda 1','bearer','recebeu 434 tokens'),
  ('0xb6fcf1020833243c8a51721bda1f2429654a21b1','ator onda 2','bearer','recebeu 6 tokens'),
  ('0xf8De7f08429D091F3FF2E05d7C20fAE2c588E41c','ator onda 3','bearer','drenando em 14/dez'),
  ('0x555F4c3E9cA276255D7BC09b4921D707Bdf96e83','ator onda 3b','bearer','drenando em 14/dez')
on conflict (address) do nothing;

create table if not exists afra_events (
  id bigint generated always as identity primary key,
  block_num bigint,
  tx_hash text,
  owner_addr text,
  operator_addr text,
  nft_contract text,
  approved bool,
  seen_at timestamptz default now()
);
