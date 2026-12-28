"use client";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useT } from "@/hooks/i18n/useT";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { normalizarTags } from "@/lib/contacts/tag-normalizada";
import { contactPatchSchema, type ContactPatch } from "@/lib/schemas/contacts";
import { useUpdateContact } from "@/hooks/contacts/useUpdateContact";
import { CustomFieldsEditor, type CustomFieldDef } from "@/components/contacts/CustomFieldsEditor";
import {
  EtiquetasDoContato,
  escSoLimpaORascunhoDeEtiqueta,
} from "@/components/contacts/EtiquetasDoContato";
import type { Contact } from "@/lib/types/contacts";
import { phoneForDisplay } from "@/lib/channels/phone-variants";
import { ehIdentificadorTecnico } from "@/lib/contacts/rotulo-do-contato";
import {
  ORIGENS_INFORMADAS,
  ROTULO_DA_ORIGEM_INFORMADA,
  origemInformadaDe,
} from "@/lib/contacts/origem-informada";

interface FormShape {
  name?: string;
  email?: string;
  phone_number?: string;
  birthdate?: string;
  cpf?: string;
  endereco?: string;
  /** As etiquetas do contato: o seletor com autocompletar grava esta lista. */
  tags?: string[];
  /** "Como chegou" — vazio = não informado. */
  origem_informada?: string;
  custom_fields?: Record<string, unknown>;
}

interface Props {
  contact: Contact;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Definições vindas de `crm_pipelines.settings.fields[]`. Vazio = a seção some. */
  customFieldDefs?: CustomFieldDef[];
  /** Etiquetas já usadas na organização (`useContactTagVocabulary`). */
  vocabulario?: readonly string[] | null;
  /** `pipelines.settings.canonical_tags` do funil padrão. */
  canonicalTags?: readonly string[] | null;
}

export function EditContactDialog({
  contact,
  open,
  onOpenChange,
  customFieldDefs = [],
  vocabulario,
  canonicalTags,
}: Props) {
  const t = useT();
  const update = useUpdateContact(contact.id);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<FormShape>({
    defaultValues: {
      name: contact.name ?? "",
      email: contact.email ?? "",
      phone_number: contact.phone_number ? phoneForDisplay(contact.phone_number) : "",
      birthdate: contact.birthdate ?? "",
      cpf: "",
      endereco: typeof contact.custom_fields?.endereco === "string" ? contact.custom_fields.endereco : "",
      tags: contact.tags,
      origem_informada: origemInformadaDe(contact.source_metadata) ?? "",
      custom_fields: contact.custom_fields ?? {},
    },
  });

  const customFields = useWatch({ control: form.control, name: "custom_fields" });
  const tags = useWatch({ control: form.control, name: "tags" }) ?? [];
  // Sem nome no cadastro, a ficha chama a pessoa pelo nome do WhatsApp e o campo
  // abria vazio, como formulário que não carregou. O nome é OFERECIDO, nunca
  // preenchido sozinho (porte do upstream #5314).
  const nomeDigitado = useWatch({ control: form.control, name: "name" }) ?? "";
  const nomeDoWhatsapp = contact.display_name?.trim() ?? "";
  const ofereceNomeDoWhatsapp =
    !contact.name?.trim() && !nomeDigitado.trim() && !ehIdentificadorTecnico(nomeDoWhatsapp);
  // A etiqueta que o texto AINDA digitado no campo de etiquetas viraria — o
  // campo avisa pelo `onPendente`, e o `Salvar` inclui isto no payload. Sem
  // isso, quem digita e salva sem Enter perde o texto em silêncio (defeito
  // medido na tela do PR #2831).
  const [etiquetaPendente, setEtiquetaPendente] = useState<string | null>(null);
  // "Apagar CPF" só MARCA; o CPF sai no Salvar, junto com o resto. Apagar na hora
  // reabriria o formulário com os dados do servidor e perderia o que a pessoa já
  // tinha editado aqui.
  const [apagarCpf, setApagarCpf] = useState(false);

  useEffect(() => {
    if (open) {
      form.reset({
        name: contact.name ?? "",
        email: contact.email ?? "",
        phone_number: contact.phone_number ? phoneForDisplay(contact.phone_number) : "",
        birthdate: contact.birthdate ?? "",
        cpf: "",
        endereco: typeof contact.custom_fields?.endereco === "string" ? contact.custom_fields.endereco : "",
        tags: contact.tags,
        origem_informada: origemInformadaDe(contact.source_metadata) ?? "",
        custom_fields: contact.custom_fields ?? {},
      });
    }
  }, [open, contact, form]);

  // Na ficha o diálogo fica MONTADO entre aberturas, e o pendente também:
  // fechar por qualquer caminho o descarta, senão o texto de uma edição
  // cancelada entra no próximo Salvar, e um chip removido volta sozinho.
  function mudarAbertura(v: boolean) {
    if (!v) {
      setEtiquetaPendente(null);
      setApagarCpf(false);
    }
    onOpenChange(v);
  }

  async function onSubmit(values: FormShape) {
    setServerError(null);
    // O texto que ficou NO CAMPO sem Enter não pode sumir ao salvar (defeito
    // medido na tela do PR #2831): quem digita "cliente diamante", ou uma
    // etiqueta que já existe, e clica em Salvar espera a etiqueta gravada. O
    // campo já resolveu o pendente pela MESMA régua do Enter — reusa a grafia
    // existente, ou cria a nova — e ela entra no payload aqui.
    // A MESMA normalização da API (lib/contacts/tag-normalizada): o que a ficha
    // grava é o que o filtro `?tag=` casa (issue #1224).
    const tags = normalizarTags([
      ...(values.tags ?? []),
      ...(etiquetaPendente ? [etiquetaPendente] : []),
    ]);

    const payload: Record<string, unknown> = {};
    // Campo LIMPO vai como `null` (auditoria L4, achado 33): antes o vazio
    // simplesmente não viajava, o servidor não mexia em nada e a tela dizia
    // "Contato atualizado" com o e-mail velho ainda gravado. Vazio que já era
    // vazio continua fora do payload — não há o que apagar.
    const texto = (atual: string | undefined, gravado: string | null | undefined) => {
      const limpo = atual?.trim() ?? "";
      if (limpo) return limpo;
      return gravado ? null : undefined;
    };
    const campos = {
      name: texto(values.name, contact.name),
      email: texto(values.email, contact.email),
      phone_number: texto(values.phone_number, contact.phone_number),
      birthdate: texto(values.birthdate, contact.birthdate),
    };
    for (const [k, v] of Object.entries(campos)) if (v !== undefined) payload[k] = v;
    if (apagarCpf) payload.cpf = null;
    else if (values.cpf?.trim()) payload.cpf = values.cpf.trim();
    payload.tags = tags;
    const origemGravada = origemInformadaDe(contact.source_metadata);
    const origemEscolhida = values.origem_informada || null;
    if (origemEscolhida !== origemGravada) payload.origem_informada = origemEscolhida;
    // Sempre no payload, mesmo vazio: o PATCH SUBSTITUI, e é assim que apagar um
    // campo pela tela chega ao banco.
    const customFields = { ...values.custom_fields };
    if (values.endereco?.trim()) customFields.endereco = values.endereco.trim();
    else delete customFields.endereco;
    payload.custom_fields = customFields;

    const parsed = contactPatchSchema.safeParse(payload);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      setServerError(first?.message ? t(first.message) : t("Dados inválidos"));
      return;
    }
    try {
      await update.mutateAsync(parsed.data as ContactPatch);
      toast.success(t("Contato atualizado"));
      mudarAbertura(false);
    } catch {
      // hook handles toast
    }
  }

  return (
    <Dialog open={open} onOpenChange={mudarAbertura}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto"
        onEscapeKeyDown={escSoLimpaORascunhoDeEtiqueta}
      >
        <DialogHeader>
          <DialogTitle>{t("Editar contato")}</DialogTitle>
          <DialogDescription>{t("Atualize os dados deste contato.")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ec-name">{t("Nome")}</Label>
            <Input id="ec-name" {...form.register("name")} />
            {ofereceNomeDoWhatsapp && (
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>{t("Este contato ainda não tem nome no cadastro.")}</p>
                <div className="flex flex-wrap items-center gap-x-2">
                  <span className="break-all">
                    {t("Nome")} · WhatsApp: {nomeDoWhatsapp}
                  </span>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs"
                    aria-label={`${t("Usar este nome")}: ${nomeDoWhatsapp}`}
                    disabled={update.isPending}
                    onClick={() => form.setValue("name", nomeDoWhatsapp, { shouldDirty: true })}
                  >
                    {t("Usar este nome")}
                  </Button>
                </div>
              </div>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ec-email">Email</Label>
            <Input id="ec-email" type="email" {...form.register("email")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ec-phone">{t("Telefone (DDD + número)")}</Label>
            <Input id="ec-phone" {...form.register("phone_number")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ec-birthdate">{t("Data de nascimento")}</Label>
            <Input id="ec-birthdate" type="date" {...form.register("birthdate")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ec-cpf">CPF</Label>
            <Input id="ec-cpf" inputMode="numeric" autoComplete="off" disabled={apagarCpf} placeholder={contact.cpf_available ? t("CPF cadastrado — digite para substituir") : t("Somente números")} {...form.register("cpf")} />
            {contact.cpf_available &&
              (apagarCpf ? (
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-destructive">
                  <span>{t("O CPF será apagado quando você salvar.")}</span>
                  <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => setApagarCpf(false)}>
                    {t("Manter o CPF")}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  disabled={update.isPending}
                  onClick={() => {
                    form.setValue("cpf", "");
                    setApagarCpf(true);
                  }}
                >
                  {t("Apagar CPF")}
                </Button>
              ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ec-endereco">{t("Endereço")}</Label>
            <Textarea id="ec-endereco" rows={2} {...form.register("endereco")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ec-origem">{t("Como chegou")}</Label>
            <select
              id="ec-origem"
              {...form.register("origem_informada")}
              disabled={update.isPending}
              className="h-11 w-full rounded-md border border-input bg-background px-2 text-base focus:outline-hidden focus:ring-1 focus:ring-ring md:text-sm lg:h-9"
            >
              <option value="">{t("Não informado")}</option>
              {ORIGENS_INFORMADAS.map((o) => (
                <option key={o} value={o}>
                  {t(ROTULO_DA_ORIGEM_INFORMADA[o])}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ec-tags">{t("Etiquetas")}</Label>
            <EtiquetasDoContato
              inputId="ec-tags"
              value={tags}
              onPendente={setEtiquetaPendente}
              onChange={(next) => form.setValue("tags", next, { shouldDirty: true })}
              vocabulario={vocabulario}
              canonicalTags={canonicalTags}
              disabled={update.isPending}
            />
          </div>
          {customFieldDefs.length > 0 && (
            <div className="space-y-3 rounded-md border border-border p-3">
              <div>
                <h3 className="text-sm font-medium">{t("Campos personalizados")}</h3>
                <p className="text-xs text-muted-foreground">
                  {t("Campos definidos no funil padrão da organização.")}
                </p>
              </div>
              <CustomFieldsEditor
                fields={customFieldDefs}
                mode="contact"
                value={customFields ?? {}}
                onChange={(next) => form.setValue("custom_fields", next, { shouldDirty: true })}
              />
            </div>
          )}
          {serverError && <p className="text-sm text-error-fg">{serverError}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => mudarAbertura(false)}
              disabled={update.isPending}
            >
              {t("Cancelar")}
            </Button>
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? t("Salvando…") : t("Salvar")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
