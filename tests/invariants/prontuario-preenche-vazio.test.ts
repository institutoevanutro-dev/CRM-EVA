import { beforeAll, describe, expect, it } from "vitest";
import { lastLine, sql } from "./gov-helpers";

/**
 * O Prontuário preenche só o que está VAZIO no contato do CRM (migration 0467).
 *
 * `fn_prontuario_fill_empty_contact` é a função que a rota
 * `POST /api/v1/prontuario/contacts/{id}/preencher` chama. As regras moram no
 * corpo dela, e é aqui que se mede: preenche o vazio, não troca o que existe,
 * nunca toca o nome, pula (e reporta em `em_uso`) o valor que já é de outra
 * ficha da organização, exige o vínculo e não alcança outra organização.
 * Dados fictícios.
 */

const ORG = "04670000-0000-4000-8000-000000000001";
const OTHER = "04670000-0000-4000-8000-000000000002";
const USER = "04670000-0000-4000-8000-000000000003";
const TOKEN = "04670000-0000-4000-8000-000000000004";
const TOKEN_LEITURA = "04670000-0000-4000-8000-000000000005";
const VAZIO = "04670000-0000-4000-8000-000000000010";
const CHEIO = "04670000-0000-4000-8000-000000000011";
const DONO = "04670000-0000-4000-8000-000000000012";
const SEGUNDO = "04670000-0000-4000-8000-000000000013";
const ANONIMO = "04670000-0000-4000-8000-000000000014";
const DE_FORA = "04670000-0000-4000-8000-000000000015";
const P_VAZIO = "04670000-0000-4000-8000-000000000020";
const P_CHEIO = "04670000-0000-4000-8000-000000000021";
const P_SEGUNDO = "04670000-0000-4000-8000-000000000022";
const P_ANONIMO = "04670000-0000-4000-8000-000000000023";
const P_DE_FORA = "04670000-0000-4000-8000-000000000024";

const endereco = { logradouro: "Rua Fictícia", numero: "10", cidade: "Vitória", uf: "ES", cep: "29000000" };
const json = (q: string) => JSON.parse(lastLine(sql(q))) as Record<string, unknown>;
const lit = (v: string | null) => (v === null ? "null" : `'${v}'`);
function preencher(o: { org?: string; patient: string; contact: string; token?: string; birth?: string | null;
  phone?: string | null; email?: string | null; cpf?: string | null; address?: object | null }) {
  return `select public.fn_prontuario_fill_empty_contact('${o.org ?? ORG}','${o.patient}','${o.contact}','${o.token ?? TOKEN}',`
    + `${lit(o.birth ?? null)},${lit(o.phone ?? null)},${lit(o.email ?? null)},${lit(o.cpf ?? null)},`
    + `${o.address ? `'${JSON.stringify(o.address)}'` : "null"});`;
}
const ficha = (id: string) => json(`select jsonb_build_object('name',name,'display_name',display_name,'birth',birthdate,
  'phone',phone_number,'email',email,'cpf_hash',cpf_hash,'cifrado',cpf_encrypted is not null,'fields',custom_fields,
  'updated_at',updated_at) from public.contacts where id='${id}';`);

beforeAll(() => {
  sql(`
    insert into private.app_secrets(name,value) values('nuvemshop_oauth_key','fixture-key-0467-only-local-not-a-secret')
      on conflict(name) do update set value=excluded.value;
    insert into auth.users(id,email) values('${USER}','preenche-vazio@invariant.test');
    insert into public.organizations(id,slug,legal_name,display_name) values
      ('${ORG}','preenche-vazio','Teste','Teste'),('${OTHER}','preenche-vazio-outra','Outra','Outra');
    insert into public.api_tokens(id,organization_id,created_by,name,prefix,token_hash,scopes) values
      ('${TOKEN}','${ORG}','${USER}','Escrita','dsk_test',decode(repeat('c',64),'hex'),'["prontuario:contacts:write"]'),
      ('${TOKEN_LEITURA}','${ORG}','${USER}','Leitura','dsk_leit',decode(repeat('d',64),'hex'),'["prontuario:contacts:read"]');
    insert into public.contacts(id,organization_id,name,display_name) values
      ('${VAZIO}','${ORG}','Paciente Vazio','Paciente Vazio'),
      ('${SEGUNDO}','${ORG}','Paciente Segundo','Paciente Segundo'),
      ('${DE_FORA}','${OTHER}','Paciente de Fora','Paciente de Fora');
    insert into public.contacts(id,organization_id,name,display_name,birthdate,phone_number,email,custom_fields) values
      ('${CHEIO}','${ORG}','Paciente Cheio','Paciente Cheio','1980-05-05','+5527911110000','cheio@invariant.test','{"endereco":"Rua Antiga, 1"}');
    insert into public.contacts(id,organization_id,name,phone_number,email,cpf_hash,cpf_encrypted) values
      ('${DONO}','${ORG}','Dono dos Dados','+5527922220000','dono@invariant.test',public.cpf_indice('52998224725'),public.encrypt_cpf('52998224725'));
    insert into public.contacts(id,organization_id,name,is_anonymized,anonymized_at) values
      ('${ANONIMO}','${ORG}','Cliente Anonimizado #1',true,now());
    insert into public.prontuario_contact_links(organization_id,source_patient_id,contact_id,linked_by_api_token_id) values
      ('${ORG}','${P_VAZIO}','${VAZIO}','${TOKEN}'),('${ORG}','${P_CHEIO}','${CHEIO}','${TOKEN}'),
      ('${ORG}','${P_SEGUNDO}','${SEGUNDO}','${TOKEN}'),('${ORG}','${P_ANONIMO}','${ANONIMO}','${TOKEN}'),
      ('${OTHER}','${P_DE_FORA}','${DE_FORA}','${TOKEN}');
  `);
});

describe("o Prontuário preenche só o vazio do contato (0467)", () => {
  it("preenche o que está vazio, cifra o CPF, monta o endereço e não toca o nome", () => {
    const r = json(preencher({ patient: P_VAZIO, contact: VAZIO, birth: "1990-01-01", phone: "+5527933330000",
      email: " vazio@invariant.test ", cpf: "111.444.777-35", address: endereco }));
    expect(r).toMatchObject({ id: VAZIO, preenchidos: ["birthdate", "phone_number", "email", "cpf", "address"], em_uso: [] });
    const f = ficha(VAZIO);
    expect(f).toMatchObject({ name: "Paciente Vazio", display_name: "Paciente Vazio", birth: "1990-01-01",
      phone: "+5527933330000", email: "vazio@invariant.test", cifrado: true });
    expect(f.cpf_hash).toBe(lastLine(sql(`select public.cpf_indice('11144477735');`)));
    expect((f.fields as Record<string, unknown>).endereco).toContain("Rua Fictícia");
    expect(JSON.stringify(f.fields)).not.toContain("11144477735");
    expect(r.updated_at).toBe(f.updated_at);
  });

  it("repetir não preenche nada nem mexe na ficha (idempotente)", () => {
    const antes = ficha(VAZIO);
    const r = json(preencher({ patient: P_VAZIO, contact: VAZIO, birth: "1991-02-02", phone: "+5527944440000",
      email: "outro@invariant.test", cpf: "39053344705", address: { ...endereco, numero: "99" } }));
    expect(r).toMatchObject({ preenchidos: [], em_uso: [] });
    expect(ficha(VAZIO)).toEqual(antes);
  });

  it("não troca o que já existe: só o CPF, que estava vazio, entra", () => {
    const antes = ficha(CHEIO);
    const r = json(preencher({ patient: P_CHEIO, contact: CHEIO, birth: "1999-09-09", phone: "+5527955550000",
      email: "novo@invariant.test", cpf: "39053344705", address: endereco }));
    expect(r).toMatchObject({ preenchidos: ["cpf"], em_uso: [] });
    const f = ficha(CHEIO);
    expect(f).toMatchObject({ name: "Paciente Cheio", display_name: "Paciente Cheio", birth: antes.birth,
      phone: antes.phone, email: antes.email, fields: antes.fields, cifrado: true });
  });

  it("valor que já é de outra ficha da organização não entra e volta em em_uso", () => {
    const r = json(preencher({ patient: P_SEGUNDO, contact: SEGUNDO, birth: "1985-03-03", phone: "+5527922220000",
      email: "DONO@Invariant.test", cpf: "52998224725" }));
    expect(r).toMatchObject({ preenchidos: ["birthdate"], em_uso: ["phone_number", "email", "cpf"] });
    expect(ficha(SEGUNDO)).toMatchObject({ birth: "1985-03-03", phone: null, email: null, cpf_hash: null, cifrado: false });
  });

  it("dado de outra organização não conta como em uso", () => {
    sql(`update public.contacts set phone_number='+5527966660000' where id='${DE_FORA}';`);
    const r = json(preencher({ patient: P_SEGUNDO, contact: SEGUNDO, phone: "+5527966660000" }));
    expect(r).toMatchObject({ preenchidos: ["phone_number"], em_uso: [] });
  });

  it("exige o vínculo; contato anonimizado é recusado", () => {
    expect(() => sql(preencher({ patient: P_VAZIO, contact: DONO, birth: "1990-01-01" }))).toThrow(/prontuario_link_unavailable/);
    expect(() => sql(preencher({ patient: P_CHEIO, contact: VAZIO, birth: "1990-01-01" }))).toThrow(/prontuario_link_unavailable/);
    expect(() => sql(preencher({ patient: P_ANONIMO, contact: ANONIMO, birth: "1990-01-01" }))).toThrow(/prontuario_contact_unavailable/);
    expect(ficha(DONO).birth).toBeNull();
  });

  it("outra organização não alcança, e token sem escopo de escrita não escreve", () => {
    expect(() => sql(preencher({ patient: P_DE_FORA, contact: DE_FORA, birth: "1990-01-01" }))).toThrow(/prontuario_link_unavailable/);
    expect(() => sql(preencher({ org: OTHER, patient: P_DE_FORA, contact: DE_FORA, birth: "1990-01-01" }))).toThrow(/prontuario_token_invalid/);
    expect(() => sql(preencher({ patient: P_SEGUNDO, contact: SEGUNDO, token: TOKEN_LEITURA, email: "x@invariant.test" }))).toThrow(/prontuario_token_invalid/);
    expect(ficha(DE_FORA).birth).toBeNull();
    expect(ficha(SEGUNDO).email).toBeNull();
  });

  it("CPF fora de forma é recusado", () => {
    expect(() => sql(preencher({ patient: P_SEGUNDO, contact: SEGUNDO, cpf: "11111111111" }))).toThrow(/prontuario_input_invalid/);
  });

  it("anon e authenticated não executam; service_role executa", () => {
    const assinatura = "public.fn_prontuario_fill_empty_contact(uuid,uuid,uuid,uuid,date,text,text,text,jsonb)";
    for (const papel of ["anon", "authenticated"])
      expect(lastLine(sql(`select has_function_privilege('${papel}','${assinatura}','EXECUTE');`))).toBe("f");
    expect(lastLine(sql(`select has_function_privilege('service_role','${assinatura}','EXECUTE');`))).toBe("t");
  });
});

// Revisão do #765 (I1 e B9). O celular BR é a mesma pessoa com e sem o nono
// dígito (`lib/channels/phone-variants.ts`, migration 0198): a ficha que já tem
// uma grafia tem de aparecer em `em_uso` para a outra, e o que entra é gravado
// na forma canônica, com o nono.
const NONO_A = "04670000-0000-4000-8000-000000000030";
const NONO_B = "04670000-0000-4000-8000-000000000031";
const TITULAR_COM = "04670000-0000-4000-8000-000000000032";
const TITULAR_SEM = "04670000-0000-4000-8000-000000000033";
const FUNDIDO = "04670000-0000-4000-8000-000000000034";
const ESTRUTURADO = "04670000-0000-4000-8000-000000000035";
const P_NONO_A = "04670000-0000-4000-8000-000000000040";
const P_NONO_B = "04670000-0000-4000-8000-000000000041";
const P_FUNDIDO = "04670000-0000-4000-8000-000000000042";
const P_ESTRUTURADO = "04670000-0000-4000-8000-000000000043";

describe("nono dígito, contato fundido e endereço só estruturado (revisão do #765)", () => {
  beforeAll(() => {
    sql(`
      insert into public.contacts(id,organization_id,name) values
        ('${NONO_A}','${ORG}','Paciente Nono A'),('${NONO_B}','${ORG}','Paciente Nono B'),('${FUNDIDO}','${ORG}','Paciente Fundido');
      insert into public.contacts(id,organization_id,name,phone_number) values
        ('${TITULAR_COM}','${ORG}','Titular com o nono','+5527999990000'),
        ('${TITULAR_SEM}','${ORG}','Titular sem o nono','+553188887777');
      insert into public.contacts(id,organization_id,name,custom_fields) values
        ('${ESTRUTURADO}','${ORG}','Paciente Estruturado','{"endereco_estruturado":{"logradouro":"Rua Só Estruturada"}}');
      insert into public.prontuario_contact_links(organization_id,source_patient_id,contact_id,linked_by_api_token_id) values
        ('${ORG}','${P_NONO_A}','${NONO_A}','${TOKEN}'),('${ORG}','${P_NONO_B}','${NONO_B}','${TOKEN}'),
        ('${ORG}','${P_FUNDIDO}','${FUNDIDO}','${TOKEN}'),('${ORG}','${P_ESTRUTURADO}','${ESTRUTURADO}','${TOKEN}');
    `);
  });

  it("sem o nono contra a ficha que já tem o número com o nono: em_uso", () => {
    const r = json(preencher({ patient: P_NONO_A, contact: NONO_A, phone: "+552799990000" }));
    expect(r).toMatchObject({ preenchidos: [], em_uso: ["phone_number"] });
    expect(ficha(NONO_A).phone).toBeNull();
  });

  it("com o nono contra a ficha antiga gravada sem o nono: em_uso", () => {
    const r = json(preencher({ patient: P_NONO_B, contact: NONO_B, phone: "+5531988887777" }));
    expect(r).toMatchObject({ preenchidos: [], em_uso: ["phone_number"] });
    expect(ficha(NONO_B).phone).toBeNull();
  });

  it("celular que chega sem o nono é gravado na forma canônica, com o nono", () => {
    const r = json(preencher({ patient: P_NONO_A, contact: NONO_A, phone: "+552798880000" }));
    expect(r).toMatchObject({ preenchidos: ["phone_number"], em_uso: [] });
    expect(ficha(NONO_A).phone).toBe("+5527998880000");
  });

  it("contato fundido não é alcançado", () => {
    sql(`update public.contacts set is_merged_into='${VAZIO}', merged_at=now() where id='${FUNDIDO}';`);
    expect(() => sql(preencher({ patient: P_FUNDIDO, contact: FUNDIDO, birth: "1990-01-01" })))
      .toThrow(/prontuario_(link|contact)_unavailable/);
    expect(ficha(FUNDIDO).birth).toBeNull();
  });

  it("endereço só estruturado conta como endereço que já existe", () => {
    const antes = ficha(ESTRUTURADO);
    const r = json(preencher({ patient: P_ESTRUTURADO, contact: ESTRUTURADO, address: endereco }));
    expect(r).toMatchObject({ preenchidos: [], em_uso: [] });
    expect(ficha(ESTRUTURADO).fields).toEqual(antes.fields);
  });
});

// Re-revisão do #765 (R4). A regra do nono só vale para CELULAR brasileiro: um
// fixo que ganhasse o 9 passaria a ser o celular de outra pessoa, e o "em uso"
// fundiria duas fichas. Fixo e número estrangeiro ficam como chegaram.
const FIXO = "04670000-0000-4000-8000-000000000050";
const ESTRANGEIRO = "04670000-0000-4000-8000-000000000051";
const OUTRA_PESSOA = "04670000-0000-4000-8000-000000000052";
const P_FIXO = "04670000-0000-4000-8000-000000000060";
const P_ESTRANGEIRO = "04670000-0000-4000-8000-000000000061";

describe("fixo e número estrangeiro não entram na regra do nono (re-revisão do #765)", () => {
  beforeAll(() => {
    sql(`
      insert into public.contacts(id,organization_id,name) values
        ('${FIXO}','${ORG}','Paciente Fixo'),('${ESTRANGEIRO}','${ORG}','Paciente Estrangeiro');
      insert into public.contacts(id,organization_id,name,phone_number) values
        ('${OUTRA_PESSOA}','${ORG}','Outra Pessoa','+5527933334444');
      insert into public.prontuario_contact_links(organization_id,source_patient_id,contact_id,linked_by_api_token_id) values
        ('${ORG}','${P_FIXO}','${FIXO}','${TOKEN}'),('${ORG}','${P_ESTRANGEIRO}','${ESTRANGEIRO}','${TOKEN}');
    `);
  });

  it("fixo de 8 dígitos não ganha o 9 nem acha a ficha de outra pessoa", () => {
    const r = json(preencher({ patient: P_FIXO, contact: FIXO, phone: "+552733334444" }));
    expect(r).toMatchObject({ preenchidos: ["phone_number"], em_uso: [] });
    expect(ficha(FIXO).phone).toBe("+552733334444");
  });

  it("número estrangeiro fica como chegou", () => {
    const r = json(preencher({ patient: P_ESTRANGEIRO, contact: ESTRANGEIRO, phone: "+447911123456" }));
    expect(r).toMatchObject({ preenchidos: ["phone_number"], em_uso: [] });
    expect(ficha(ESTRANGEIRO).phone).toBe("+447911123456");
  });
});
