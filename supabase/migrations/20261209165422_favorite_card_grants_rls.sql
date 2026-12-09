grant select on table public."FavoriteCard" to authenticated;

create policy "FavoriteCard: dono lê os próprios favoritos" 
  on public."FavoriteCard" 
  for select
  to authenticated 
  using ("userId" = (select auth.uid()));