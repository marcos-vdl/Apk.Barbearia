-- =============================================================
--  AGENDA 2.0: plataforma de agendamento para barbearia, salão e estética
--  Vários estabelecimentos no mesmo banco, cada um com sua marca.
--  Rode no SQL Editor do Supabase (ou com `supabase db push`).
-- =============================================================

create extension if not exists btree_gist;

-- ---------- PERFIS (todo usuário: cliente, profissional ou dono) ----------
create table public.perfis (
  id uuid primary key references auth.users on delete cascade,
  nome text not null default '',
  email text,
  telefone text,
  criado_em timestamptz not null default now()
);

create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, email, telefone)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'nome', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
          new.email,
          new.raw_user_meta_data->>'telefone')
  on conflict (id) do nothing;
  return new;
end $$;
create trigger ao_criar_usuario after insert on auth.users for each row execute function public.criar_perfil();

-- ---------- ESTABELECIMENTOS ----------
create table public.estabelecimentos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,40}$'),
  nome text not null,
  tipo text not null check (tipo in ('barbearia', 'salao', 'estetica')),
  cor text not null default '#E3B12F',
  endereco text,
  telefone text,
  chave_pix text,
  fuso text not null default 'America/Sao_Paulo',
  intervalo_min int not null default 30 check (intervalo_min between 5 and 120),
  sinal_percentual int not null default 30 check (sinal_percentual between 0 and 100),
  assinatura_ativa boolean not null default true,     -- você controla: plano pago em dia
  assinatura_ate date,
  criado_em timestamptz not null default now()
);

-- ---------- EQUIPE ----------
create table public.membros (
  id uuid primary key default gen_random_uuid(),
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  user_id uuid references auth.users on delete set null,   -- vazio até aceitar o convite
  email_convite text,
  nome text not null,
  papel text not null check (papel in ('dono', 'profissional')),
  comissao_pct numeric(5,2) not null default 50,
  atende boolean not null default true,
  ativo boolean not null default true,
  unique (estabelecimento_id, user_id)
);

create table public.servicos (
  id uuid primary key default gen_random_uuid(),
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  nome text not null,
  categoria text not null default 'Geral',
  duracao_min int not null check (duracao_min between 5 and 600),
  preco numeric(10,2) not null check (preco >= 0),
  exige_sinal boolean not null default false,
  ativo boolean not null default true
);

-- Especialidades: quais serviços cada profissional faz
create table public.membro_servicos (
  membro_id uuid not null references public.membros on delete cascade,
  servico_id uuid not null references public.servicos on delete cascade,
  primary key (membro_id, servico_id)
);

create table public.expediente (
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  dia_semana smallint not null check (dia_semana between 0 and 6),
  abre time not null,
  fecha time not null,
  pausa_inicio time,
  pausa_fim time,
  primary key (estabelecimento_id, dia_semana)
);

create table public.bloqueios (
  id uuid primary key default gen_random_uuid(),
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  membro_id uuid not null references public.membros on delete cascade,
  inicio timestamptz not null,
  fim timestamptz not null check (fim > inicio),
  motivo text not null default 'Bloqueado'
);

-- ---------- CLIENTES DE CADA ESTABELECIMENTO ----------
create table public.clientes_estabelecimento (
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  cliente_id uuid not null references public.perfis on delete cascade,
  observacoes text,
  criado_em timestamptz not null default now(),
  primary key (estabelecimento_id, cliente_id)
);

-- ---------- PACOTES DE SESSÕES ----------
create table public.pacotes (
  id uuid primary key default gen_random_uuid(),
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  nome text not null,
  servico_id uuid not null references public.servicos on delete cascade,
  sessoes int not null check (sessoes > 0),
  preco numeric(10,2) not null,
  validade_dias int not null default 90,
  ativo boolean not null default true
);

create table public.pacotes_cliente (
  id uuid primary key default gen_random_uuid(),
  pacote_id uuid not null references public.pacotes on delete cascade,
  cliente_id uuid not null references public.perfis on delete cascade,
  sessoes_total int not null,
  sessoes_restantes int not null check (sessoes_restantes >= 0),
  validade timestamptz not null,
  pago boolean not null default false,               -- vira true quando o Pix cai
  criado_em timestamptz not null default now()
);

-- ---------- AGENDAMENTOS ----------
create table public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  cliente_id uuid not null references public.perfis on delete cascade,
  profissional_id uuid not null references public.membros on delete restrict,
  servico_id uuid not null references public.servicos on delete restrict,
  inicio timestamptz not null,
  fim timestamptz not null check (fim > inicio),
  status text not null default 'confirmado' check (status in ('reservado', 'confirmado', 'concluido', 'cancelado', 'falta')),
  preco numeric(10,2) not null,
  pagamento text not null check (pagamento in ('local', 'pix', 'sinal', 'pacote')),
  valor_pago numeric(10,2) not null default 0,
  pacote_cliente_id uuid references public.pacotes_cliente on delete set null,
  criado_em timestamptz not null default now(),
  -- NINGUÉM marca dois clientes no mesmo horário do mesmo profissional:
  constraint sem_horario_duplo exclude using gist (
    profissional_id with =, tstzrange(inicio, fim) with &&
  ) where (status in ('reservado', 'confirmado', 'concluido'))
);
create index on public.agendamentos (estabelecimento_id, inicio);
create index on public.agendamentos (cliente_id, inicio);

-- ---------- FICHA / ANAMNESE ----------
create table public.fichas_modelo (
  estabelecimento_id uuid primary key references public.estabelecimentos on delete cascade,
  perguntas jsonb not null default '[]'          -- [{id, texto, tipo: 'sim_nao'|'texto'}]
);
create table public.fichas (
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  cliente_id uuid not null references public.perfis on delete cascade,
  respostas jsonb not null,
  preenchida_em timestamptz not null default now(),
  primary key (estabelecimento_id, cliente_id)
);

create table public.promocoes (
  id uuid primary key default gen_random_uuid(),
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  titulo text not null,
  descricao text not null default '',
  valida_ate date
);

-- ---------- PAGAMENTOS PIX ----------
create table public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  estabelecimento_id uuid not null references public.estabelecimentos on delete cascade,
  agendamento_id uuid references public.agendamentos on delete set null,
  pacote_cliente_id uuid references public.pacotes_cliente on delete set null,
  valor numeric(10,2) not null,
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'expirado', 'recusado')),
  provedor_id text,
  copia_e_cola text,
  qr_base64 text,
  expira_em timestamptz,
  pago_em timestamptz,
  criado_em timestamptz not null default now()
);

-- Token do Mercado Pago de cada estabelecimento. Só as Edge Functions leem (sem política = ninguém do app acessa).
create table public.credenciais_pagamento (
  estabelecimento_id uuid primary key references public.estabelecimentos on delete cascade,
  mercadopago_token text not null
);

-- =============================================================
--  FUNÇÕES DE PERMISSÃO
-- =============================================================
create or replace function public.eh_membro(est uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where estabelecimento_id = est and user_id = auth.uid() and ativo);
$$;
create or replace function public.eh_dono(est uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where estabelecimento_id = est and user_id = auth.uid() and ativo and papel = 'dono');
$$;
create or replace function public.meu_membro(est uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from membros where estabelecimento_id = est and user_id = auth.uid() and ativo limit 1;
$$;

-- =============================================================
--  REGRAS DE ACESSO (RLS)
-- =============================================================
alter table public.perfis enable row level security;
alter table public.estabelecimentos enable row level security;
alter table public.membros enable row level security;
alter table public.servicos enable row level security;
alter table public.membro_servicos enable row level security;
alter table public.expediente enable row level security;
alter table public.bloqueios enable row level security;
alter table public.clientes_estabelecimento enable row level security;
alter table public.pacotes enable row level security;
alter table public.pacotes_cliente enable row level security;
alter table public.agendamentos enable row level security;
alter table public.fichas_modelo enable row level security;
alter table public.fichas enable row level security;
alter table public.promocoes enable row level security;
alter table public.pagamentos enable row level security;
alter table public.credenciais_pagamento enable row level security;

-- Perfis: o próprio, ou clientes do estabelecimento para a equipe
create policy "perfil: ver o meu" on public.perfis for select using (id = auth.uid());
create policy "perfil: equipe vê clientes" on public.perfis for select using (
  exists (select 1 from clientes_estabelecimento c where c.cliente_id = perfis.id and eh_membro(c.estabelecimento_id)));
create policy "perfil: equipe vê colegas" on public.perfis for select using (
  exists (select 1 from membros m where m.user_id = perfis.id and eh_membro(m.estabelecimento_id)));
create policy "perfil: editar o meu" on public.perfis for update using (id = auth.uid());

-- Catálogo público (qualquer um com o link vê nome, serviços, equipe e horários)
create policy "est: ver" on public.estabelecimentos for select using (true);
create policy "est: dono edita" on public.estabelecimentos for update using (eh_dono(id));

create policy "membros: ver" on public.membros for select using (ativo or eh_membro(estabelecimento_id));
create policy "membros: dono gerencia" on public.membros for all using (eh_dono(estabelecimento_id)) with check (eh_dono(estabelecimento_id));

create policy "servicos: ver" on public.servicos for select using (true);
create policy "servicos: dono gerencia" on public.servicos for all using (eh_dono(estabelecimento_id)) with check (eh_dono(estabelecimento_id));

create policy "especialidades: ver" on public.membro_servicos for select using (true);
create policy "especialidades: dono gerencia" on public.membro_servicos for all
  using (exists (select 1 from membros m where m.id = membro_id and eh_dono(m.estabelecimento_id)))
  with check (exists (select 1 from membros m where m.id = membro_id and eh_dono(m.estabelecimento_id)));

create policy "expediente: ver" on public.expediente for select using (true);
create policy "expediente: dono gerencia" on public.expediente for all using (eh_dono(estabelecimento_id)) with check (eh_dono(estabelecimento_id));

create policy "pacotes: ver" on public.pacotes for select using (true);
create policy "pacotes: dono gerencia" on public.pacotes for all using (eh_dono(estabelecimento_id)) with check (eh_dono(estabelecimento_id));

create policy "fichas_modelo: ver" on public.fichas_modelo for select using (true);
create policy "fichas_modelo: dono gerencia" on public.fichas_modelo for all using (eh_dono(estabelecimento_id)) with check (eh_dono(estabelecimento_id));

create policy "promocoes: ver" on public.promocoes for select using (true);
create policy "promocoes: dono gerencia" on public.promocoes for all using (eh_dono(estabelecimento_id)) with check (eh_dono(estabelecimento_id));

-- Bloqueios: equipe vê; dono bloqueia de qualquer um, profissional só os próprios
create policy "bloqueios: equipe vê" on public.bloqueios for select using (eh_membro(estabelecimento_id));
create policy "bloqueios: criar" on public.bloqueios for insert with check (eh_dono(estabelecimento_id) or membro_id = meu_membro(estabelecimento_id));
create policy "bloqueios: apagar" on public.bloqueios for delete using (eh_dono(estabelecimento_id) or membro_id = meu_membro(estabelecimento_id));

-- Clientes do estabelecimento
create policy "clientes: ver" on public.clientes_estabelecimento for select using (cliente_id = auth.uid() or eh_membro(estabelecimento_id));
create policy "clientes: entrar" on public.clientes_estabelecimento for insert with check (cliente_id = auth.uid());
create policy "clientes: equipe anota" on public.clientes_estabelecimento for update using (eh_membro(estabelecimento_id));

-- Agendamentos: cliente vê os seus; dono vê todos; profissional vê os dele.
-- Criar e cancelar só pelas funções agendar() e cancelar_agendamento().
create policy "agendamentos: ver" on public.agendamentos for select using (
  cliente_id = auth.uid() or eh_dono(estabelecimento_id) or profissional_id = meu_membro(estabelecimento_id));
create policy "agendamentos: equipe atualiza" on public.agendamentos for update using (
  eh_dono(estabelecimento_id) or profissional_id = meu_membro(estabelecimento_id));

create policy "pacotes_cliente: ver" on public.pacotes_cliente for select using (
  cliente_id = auth.uid() or exists (select 1 from pacotes p where p.id = pacote_id and eh_membro(p.estabelecimento_id)));

create policy "fichas: ver" on public.fichas for select using (cliente_id = auth.uid() or eh_membro(estabelecimento_id));
create policy "fichas: preencher" on public.fichas for insert with check (cliente_id = auth.uid());
create policy "fichas: atualizar" on public.fichas for update using (cliente_id = auth.uid());

create policy "pagamentos: ver" on public.pagamentos for select using (
  eh_dono(estabelecimento_id)
  or exists (select 1 from agendamentos a where a.id = agendamento_id and a.cliente_id = auth.uid())
  or exists (select 1 from pacotes_cliente pc where pc.id = pacote_cliente_id and pc.cliente_id = auth.uid()));

-- =============================================================
--  FUNÇÕES DO APP
-- =============================================================

-- Horários ocupados (sem dados do cliente), para o app montar a grade de vagas.
create or replace function public.ocupados(p_est uuid, p_de timestamptz, p_ate timestamptz)
returns table (profissional_id uuid, inicio timestamptz, fim timestamptz)
language sql stable security definer set search_path = public as $$
  select a.profissional_id, a.inicio, a.fim from agendamentos a
   where a.estabelecimento_id = p_est and a.inicio < p_ate and a.fim > p_de
     and (a.status in ('confirmado', 'concluido') or (a.status = 'reservado' and a.criado_em > now() - interval '15 minutes'))
  union all
  select b.membro_id, b.inicio, b.fim from bloqueios b
   where b.estabelecimento_id = p_est and b.inicio < p_ate and b.fim > p_de;
$$;

-- Marca um horário. O banco recusa se alguém pegou o mesmo horário (constraint sem_horario_duplo).
create or replace function public.agendar(
  p_est uuid, p_servico uuid, p_profissional uuid, p_inicio timestamptz, p_pagamento text, p_pacote_cliente uuid default null
) returns public.agendamentos
language plpgsql security definer set search_path = public as $$
declare
  s servicos;
  novo agendamentos;
  pc pacotes_cliente;
  status_inicial text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para agendar.'; end if;
  if not exists (select 1 from estabelecimentos where id = p_est and assinatura_ativa) then
    raise exception 'Este estabelecimento não está recebendo agendamentos no momento.';
  end if;
  select * into s from servicos where id = p_servico and estabelecimento_id = p_est and ativo;
  if not found then raise exception 'Serviço não encontrado.'; end if;
  if not exists (select 1 from membro_servicos ms join membros m on m.id = ms.membro_id
                  where ms.membro_id = p_profissional and ms.servico_id = p_servico and m.ativo and m.atende) then
    raise exception 'Este profissional não faz esse serviço.';
  end if;
  if p_inicio < now() then raise exception 'Esse horário já passou.'; end if;

  -- Reservas de Pix vencidas liberam o horário
  update agendamentos set status = 'cancelado'
   where profissional_id = p_profissional and status = 'reservado' and criado_em < now() - interval '15 minutes';

  if p_pagamento = 'pacote' then
    select * into pc from pacotes_cliente
     where id = p_pacote_cliente and cliente_id = auth.uid() and pago and sessoes_restantes > 0 and validade > now()
     for update;
    if not found then raise exception 'Esse pacote não tem sessões disponíveis.'; end if;
    update pacotes_cliente set sessoes_restantes = sessoes_restantes - 1 where id = pc.id;
  end if;

  status_inicial := case when p_pagamento in ('pix', 'sinal') then 'reservado' else 'confirmado' end;

  insert into clientes_estabelecimento (estabelecimento_id, cliente_id) values (p_est, auth.uid()) on conflict do nothing;

  begin
    insert into agendamentos (estabelecimento_id, cliente_id, profissional_id, servico_id, inicio, fim, status, preco, pagamento, valor_pago, pacote_cliente_id)
    values (p_est, auth.uid(), p_profissional, p_servico, p_inicio, p_inicio + make_interval(mins => s.duracao_min), status_inicial, s.preco,
            p_pagamento, case when p_pagamento = 'pacote' then s.preco else 0 end, p_pacote_cliente)
    returning * into novo;
  exception when exclusion_violation then
    raise exception 'Alguém acabou de pegar esse horário. Escolha outro.';
  end;
  return novo;
end $$;

-- Cliente cancela o próprio horário (devolve a sessão do pacote)
create or replace function public.cancelar_agendamento(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a agendamentos;
begin
  select * into a from agendamentos where id = p_id and (cliente_id = auth.uid() or eh_membro(estabelecimento_id));
  if not found then raise exception 'Agendamento não encontrado.'; end if;
  if a.status in ('cancelado', 'concluido') then return; end if;
  update agendamentos set status = 'cancelado' where id = p_id;
  if a.pagamento = 'pacote' and a.pacote_cliente_id is not null then
    update pacotes_cliente set sessoes_restantes = sessoes_restantes + 1 where id = a.pacote_cliente_id;
  end if;
end $$;

-- Cliente entra num estabelecimento pelo link
create or replace function public.entrar_como_cliente(p_est uuid) returns void
language sql security definer set search_path = public as $$
  insert into clientes_estabelecimento (estabelecimento_id, cliente_id) values (p_est, auth.uid()) on conflict do nothing;
$$;

-- Dono cria o estabelecimento (já entra como dono, com expediente padrão)
create or replace function public.criar_estabelecimento(p_nome text, p_tipo text, p_cor text, p_slug text)
returns public.estabelecimentos
language plpgsql security definer set search_path = public as $$
declare e estabelecimentos; nome_dono text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta primeiro.'; end if;
  insert into estabelecimentos (nome, tipo, cor, slug) values (p_nome, p_tipo, p_cor, p_slug) returning * into e;
  select split_part(coalesce(nullif(nome, ''), email), ' ', 1) into nome_dono from perfis where id = auth.uid();
  insert into membros (estabelecimento_id, user_id, nome, papel, comissao_pct, atende) values (e.id, auth.uid(), coalesce(nome_dono, 'Dono'), 'dono', 100, true);
  insert into expediente (estabelecimento_id, dia_semana, abre, fecha, pausa_inicio, pausa_fim)
    select e.id, d, '09:00', '18:00', '12:00', '13:00' from generate_series(1, 5) d;
  insert into fichas_modelo (estabelecimento_id) values (e.id);
  return e;
exception when unique_violation then
  raise exception 'Esse link já está em uso. Escolha outro.';
end $$;

-- Ao entrar, o profissional convidado (pelo e-mail) é ligado à equipe
create or replace function public.aceitar_convites() returns void
language sql security definer set search_path = public as $$
  update membros set user_id = auth.uid(), email_convite = null
   where user_id is null and lower(email_convite) = lower((select email from auth.users where id = auth.uid()));
$$;

-- Compra de pacote: cria o pacote do cliente aguardando o Pix
create or replace function public.comprar_pacote(p_pacote uuid) returns public.pacotes_cliente
language plpgsql security definer set search_path = public as $$
declare p pacotes; pc pacotes_cliente;
begin
  select * into p from pacotes where id = p_pacote and ativo;
  if not found then raise exception 'Pacote não encontrado.'; end if;
  insert into clientes_estabelecimento (estabelecimento_id, cliente_id) values (p.estabelecimento_id, auth.uid()) on conflict do nothing;
  insert into pacotes_cliente (pacote_id, cliente_id, sessoes_total, sessoes_restantes, validade)
  values (p.id, auth.uid(), p.sessoes, p.sessoes, now() + make_interval(days => p.validade_dias))
  returning * into pc;
  return pc;
end $$;

grant execute on function public.ocupados, public.agendar, public.cancelar_agendamento, public.entrar_como_cliente,
  public.criar_estabelecimento, public.aceitar_convites, public.comprar_pacote to authenticated;
grant execute on function public.ocupados to anon;
