-- 0467 — O Prontuário preenche só os campos VAZIOS do contato do CRM.
--
-- Pedido do André (15/12/2026). Pacientes importados do sistema antigo têm
-- telefone, CPF, nascimento, e-mail e endereço no Prontuário, mas foram ligados
-- a contatos do CRM que só têm o nome. O CRM é o cadastro principal e o
-- Prontuário só lê dele, então os dados ficavam presos lá.
--
-- `fn_prontuario_fill_empty_contact` é o que a rota
-- `POST /api/v1/prontuario/contacts/{id}/preencher` chama. Regras, no corpo:
--   * exige o token com `prontuario:contacts:write` da organização e o vínculo
--     (org, paciente, contato) em `prontuario_contact_links`; trava o vínculo e
--     o contato (`for update`, na ordem de `fn_prontuario_patch_contact_v2`);
--     contato anonimizado ou fundido é recusado;
--   * só grava o que está vazio: `birthdate`, `phone_number`, `email`, o par
--     `cpf_hash`/`cpf_encrypted` (por `cpf_indice`/`encrypt_cpf`, CPF validado
--     como na v2) e o endereço, só quando `custom_fields` não tem `endereco` nem
--     `endereco_estruturado` (via `fn_prontuario_address_merge`);
--   * NUNCA toca `name`/`display_name`;
--   * celular BR gravado na forma canônica, COM o nono, e procurado nas duas
--     grafias (regra de `fn_upsert_wa_contact`, 0198);
--   * valor que já é de outra ficha da organização (o mesmo predicado de
--     `uniq_contacts_org_phone`/`_email`/`_cpf`) não entra e volta em `em_uso`:
--     é ficha duplicada, que se resolve juntando as fichas pela tela;
--   * devolve só os NOMES dos campos (`preenchidos`, `em_uso`), nunca valores.
-- Sem nada a preencher não há UPDATE: repetir é inofensivo.
--
-- Idempotente (`create or replace`), sem BEGIN/COMMIT. Prova:
-- tests/invariants/prontuario-preenche-vazio.test.ts.

create or replace function public.fn_prontuario_fill_empty_contact(
  p_org uuid, p_patient uuid, p_contact uuid, p_token uuid,
  p_birth date, p_phone text, p_email text, p_cpf text, p_address jsonb
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_contact public.contacts%rowtype;
  v_phone text := nullif(btrim(coalesce(p_phone,'')),'');
  v_email text := nullif(btrim(coalesce(p_email,'')),'');
  v_phone_alt text; v_digits text := regexp_replace(coalesce(p_phone,''),'\D','','g');
  v_cpf text; v_cpf_hash text;
  v_birth date; v_set_phone text; v_set_email text; v_set_cpf boolean := false; v_fields jsonb;
  v_filled text[] := '{}'; v_in_use text[] := '{}';
begin
  if not exists(select 1 from public.api_tokens where id=p_token and organization_id=p_org and revoked_at is null and scopes @> '["prontuario:contacts:write"]'::jsonb) then
    raise exception 'prontuario_token_invalid';
  end if;
  -- Celular BR: grava COM o nono e procura as duas grafias, a mesma regra de
  -- `fn_upsert_wa_contact` (0198) e de `lib/channels/phone-variants.ts`.
  if v_digits ~ '^55[1-9][0-9][6-9][0-9]{7}$' then
    v_phone_alt:='+'||v_digits; v_phone:='+55'||substring(v_digits from 3 for 2)||'9'||substring(v_digits from 5);
  elsif v_digits ~ '^55[1-9][0-9]9[6-9][0-9]{7}$' then
    v_phone:='+'||v_digits; v_phone_alt:='+55'||substring(v_digits from 3 for 2)||substring(v_digits from 6);
  end if;
  v_cpf:=nullif(regexp_replace(coalesce(p_cpf,''),'[.\s-]','','g'),'');
  if v_cpf is not null and (v_cpf !~ '^\d{11}$' or v_cpf ~ '^(.)\1{10}$') then raise exception 'prontuario_input_invalid'; end if;
  perform 1 from public.prontuario_contact_links
   where organization_id=p_org and source_patient_id=p_patient and contact_id=p_contact for update;
  if not found then raise exception 'prontuario_link_unavailable'; end if;
  select * into v_contact from public.contacts where id=p_contact and organization_id=p_org for update;
  if not found or v_contact.is_anonymized or v_contact.is_merged_into is not null then
    raise exception 'prontuario_contact_unavailable';
  end if;

  if v_contact.birthdate is null and p_birth is not null then
    v_birth:=p_birth; v_filled:=v_filled||'birthdate'::text;
  end if;
  if v_contact.phone_number is null and v_phone is not null then
    if exists(select 1 from public.contacts where organization_id=p_org and id<>p_contact and is_merged_into is null and phone_number in (v_phone,v_phone_alt))
    then v_in_use:=v_in_use||'phone_number'::text; else v_set_phone:=v_phone; v_filled:=v_filled||'phone_number'::text; end if;
  end if;
  if v_contact.email is null and v_email is not null then
    if exists(select 1 from public.contacts where organization_id=p_org and id<>p_contact and is_merged_into is null and email_normalized=lower(v_email))
    then v_in_use:=v_in_use||'email'::text; else v_set_email:=v_email; v_filled:=v_filled||'email'::text; end if;
  end if;
  if v_contact.cpf_hash is null and v_cpf is not null then
    v_cpf_hash:=public.cpf_indice(v_cpf);
    if exists(select 1 from public.contacts where organization_id=p_org and id<>p_contact and is_merged_into is null and cpf_hash=v_cpf_hash)
    then v_in_use:=v_in_use||'cpf'::text; else v_set_cpf:=true; v_filled:=v_filled||'cpf'::text; end if;
  end if;
  if coalesce(btrim(v_contact.custom_fields->>'endereco'),'')=''
     and coalesce(v_contact.custom_fields->'endereco_estruturado','{}'::jsonb) in ('{}'::jsonb,'null'::jsonb) then
    v_fields:=public.fn_prontuario_address_merge(coalesce(v_contact.custom_fields,'{}'::jsonb)-'endereco'-'endereco_estruturado',p_address);
    if v_fields ? 'endereco' then v_filled:=v_filled||'address'::text; else v_fields:=null; end if;
  end if;

  if cardinality(v_filled)>0 then
    update public.contacts set birthdate=coalesce(v_birth,birthdate),
      phone_number=coalesce(v_set_phone,phone_number), email=coalesce(v_set_email,email),
      cpf_hash=case when v_set_cpf then v_cpf_hash else cpf_hash end,
      cpf_encrypted=case when v_set_cpf then public.encrypt_cpf(v_cpf) else cpf_encrypted end,
      custom_fields=coalesce(v_fields,custom_fields)
     where id=p_contact and organization_id=p_org returning * into v_contact;
  end if;
  return jsonb_build_object('id',p_contact,'updated_at',v_contact.updated_at,
    'preenchidos',to_jsonb(v_filled),'em_uso',to_jsonb(v_in_use));
end; $$;

revoke execute on function public.fn_prontuario_fill_empty_contact(uuid,uuid,uuid,uuid,date,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.fn_prontuario_fill_empty_contact(uuid,uuid,uuid,uuid,date,text,text,text,jsonb) to service_role;
