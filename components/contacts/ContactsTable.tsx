"use client";

import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";

import type { Locale } from "date-fns";

import { useT } from "@/hooks/i18n/useT";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { format, formatRelative, isToday, isYesterday } from "date-fns";
import { toast } from "sonner";
import { CaretDown, CaretUp, ChatCircle, PencilSimple, Trash } from "@/lib/ui/icons";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChipDeEtiqueta } from "@/components/tags/ChipDeEtiqueta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { bloqueioDaExclusao, useDeleteContact, type BloqueioDaExclusao } from "@/hooks/contacts/useDeleteContact";
import { ApiError } from "@/lib/api/types";
import { useContactTagVocabulary } from "@/hooks/contacts/useContactTagVocabulary";
import type { ContactOrderBy } from "@/lib/schemas/contacts";
import type { Contact } from "@/lib/types/contacts";
import {
  ehClienteParaOFunil,
  fatosDoContatoDaApi,
  regrasDeClienteDe,
} from "@/lib/contacts/cliente-para-o-funil";
import { rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import { telefoneLegivel } from "@/lib/channels/phone-variants";
import { EditContactDialog } from "@/components/contacts/EditContactDialog";

interface Props {
  contacts: Contact[];
  orderBy: ContactOrderBy;
  orderDir: "asc" | "desc";
  onSort: (column: ContactOrderBy) => void;
}

function displayName(c: Contact, t: (texto: string) => string = (texto) => texto): string {
  return rotuloDoContato(c, t);
}

/** Hoje/ontem: relativo ("há 2 horas", "ontem"). Mais antigo: data, não dia da semana. */
// `locale` ANTES de `now`, e não depois: `now` tem default, e um parâmetro
// obrigatório atrás de um opcional obriga todo chamador a passar os dois. O
// codemod acrescentou no fim, que é o certo em 22 dos 23 casos e o errado aqui.
function formatUltimaAtividade(iso: string, locale: Locale, now = new Date()): string {
  const d = new Date(iso);
  if (isToday(d) || isYesterday(d)) {
    return formatRelative(d, now, { locale: locale });
  }
  return format(d, "dd/MM/yyyy", { locale: locale });
}

function SortableHead({
  label,
  column,
  orderBy,
  orderDir,
  onSort,
  className,
}: {
  label: string;
  column: ContactOrderBy;
  orderBy: ContactOrderBy;
  orderDir: "asc" | "desc";
  onSort: (column: ContactOrderBy) => void;
  className?: string;
}) {
  const active = orderBy === column;
  const muted = "text-muted-foreground";
  const emphasis = "text-foreground";

  return (
    <TableHead className={className}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className="inline-flex items-center gap-1 font-medium hover:text-foreground"
        aria-sort={active ? (orderDir === "asc" ? "ascending" : "descending") : "none"}
      >
        {label}
        <span className="inline-flex flex-col -space-y-1" aria-hidden>
          <CaretUp
            size={12}
            weight="bold"
            className={active && orderDir === "asc" ? emphasis : muted}
          />
          <CaretDown
            size={12}
            weight="bold"
            className={active && orderDir === "desc" ? emphasis : muted}
          />
        </span>
      </button>
    </TableHead>
  );
}

export function ContactsTable({ contacts, orderBy, orderDir, onSort }: Props) {
  const localeDaData = useLocaleDeData();
  const t = useT();
  const orgAtiva = useActiveOrg();
  const regrasDeCliente = regrasDeClienteDe(orgAtiva);
  // O autocompletar de etiquetas do diálogo de edição (#2732): o mesmo
  // vocabulário da ficha. O caminho rápido não traz as `canonical_tags` do funil.
  const vocabularioDeEtiquetas = useContactTagVocabulary(orgAtiva?.orgId ?? null);
  const del = useDeleteContact();
  const [alvo, setAlvo] = useState<Contact | null>(null);
  // A Agenda segurou a exclusão: o aviso fica DENTRO do diálogo, que é modal
  // (um toast fora dele não recebia o clique em "Abrir Agenda").
  const [bloqueio, setBloqueio] = useState<BloqueioDaExclusao | null>(null);
  // Editar pela linha, sem abrir a ficha. Sem `customFieldDefs`: os campos do
  // funil continuam na ficha (porte do upstream #2717).
  const [contatoEmEdicao, setContatoEmEdicao] = useState<Contact | null>(null);
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const router = useRouter();
  const qc = useQueryClient();

  async function iniciarConversa(c: Contact) {
    if (!c.phone_number || abrindo) return;
    setAbrindo(c.id);
    try {
      const res = await fetch("/api/v1/conversations/open-with-contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact_id: c.id, phone_number: c.phone_number }),
      });
      const json = (await res.json()) as {
        data?: { conversation_id: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data?.conversation_id) {
        throw new Error(json.error?.message ?? t("Não foi possível abrir a conversa."));
      }
      await qc.invalidateQueries({ queryKey: ["contacts"] });
      router.push(`/app/inbox?id=${json.data.conversation_id}`);
    } catch (err) {
      toast.error(err instanceof Error ? t(err.message) : t("Não foi possível abrir a conversa."));
    } finally {
      setAbrindo(null);
    }
  }

  async function confirmarExclusao() {
    if (!alvo) return;
    try {
      await del.mutateAsync(alvo.id);
      toast.success(t("Contato excluído."));
      setAlvo(null);
    } catch (err) {
      // O resto dos erros o hook já mostrou em toast.
      if (err instanceof ApiError) setBloqueio(bloqueioDaExclusao(err.details, t));
    }
  }

  // A coluna de email só existe se alguém da página TEM email: numa clínica que
  // atende pelo WhatsApp, era uma coluna inteira de "—".
  const temEmail = contacts.some((c) => Boolean(c.email));

  return (
    <>
    {/*
      No celular (abaixo de `md`) a MESMA tabela vira lista de cartões só por
      CSS: sem cabeçalho, cada linha quebra em blocos e as ações vão para o fim.
      Duas marcações (tabela + cartões) dobrariam cada ação na árvore.
    */}
    <Table className="max-md:block">
      <TableHeader className="max-md:hidden">
        <TableRow>
          <SortableHead
            label={t("Nome")}
            column="display_name"
            orderBy={orderBy}
            orderDir={orderDir}
            onSort={onSort}
          />
          {temEmail && (
            <SortableHead
              label={t("Email")}
              column="email"
              orderBy={orderBy}
              orderDir={orderDir}
              onSort={onSort}
            />
          )}
          <SortableHead
            label={t("Telefone")}
            column="phone_number"
            orderBy={orderBy}
            orderDir={orderDir}
            onSort={onSort}
          />
          <TableHead>{t("Etiquetas")}</TableHead>
          <SortableHead
            label={t("Última atividade")}
            column="last_activity_at"
            orderBy={orderBy}
            orderDir={orderDir}
            onSort={onSort}
          />
          <TableHead>{t("Situação")}</TableHead>
          <TableHead className="w-[88px]">
            <span className="sr-only">{t("Ações")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="max-md:block">
        {contacts.map((c) => (
          <TableRow
            key={c.id}
            className="cursor-pointer max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-1 max-md:py-3 max-md:[&>td]:p-0"
            // A linha inteira abre a ficha, como o cursor promete. O nome segue
            // sendo o link (teclado e leitor de tela); clique em botão ou link
            // de dentro da linha faz só o gesto dele.
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a,button,[role=dialog]")) return;
              router.push(`/app/contacts/${c.id}`);
            }}
          >
            <TableCell className="font-medium max-md:w-full max-md:text-base md:min-w-48">
              <Link href={`/app/contacts/${c.id}`} className="hover:underline">
                {displayName(c)}
              </Link>
            </TableCell>
            {temEmail && (
              <TableCell className="text-muted-foreground">
                {c.email ?? "—"}
              </TableCell>
            )}
            <TableCell className="whitespace-nowrap text-muted-foreground">
              {c.phone_number ? telefoneLegivel(c.phone_number) : "—"}
            </TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1">
                {c.tags.length === 0
                  ? <span className="text-muted-foreground text-xs">—</span>
                  : c.tags.map((tag) => (
                      <ChipDeEtiqueta key={tag} tag={tag} />
                    ))}
              </div>
            </TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground text-sm max-md:hidden">
              {c.last_activity_at
                ? formatUltimaAtividade(c.last_activity_at, localeDaData)
                : "—"}
            </TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1">
                {c.is_anonymized && <Badge variant="destructive">{t("Anonimizado")}</Badge>}
                {c.is_blocked && <Badge variant="warning">{t("Bloqueado")}</Badge>}
                {/*
                  Lê a COLUNA, nunca a tag, e só com a regra ligada: a tag
                  `cliente` é removível à mão e pelo PATCH (que substitui `tags`
                  por inteiro), e um selo que some porque alguém editou
                  etiquetas mentiria sobre um fato. Desligada, a coluna está
                  congelada e o selo mentiria do outro lado.

                  Quem responde é o MESMO predicado que escolhe o funil do card
                  (`ehClienteParaOFunil`): com "paciente pelo cadastro" ligado,
                  o selo aparece também para quem tem cadastro e nenhum horário.
                */}
                {ehClienteParaOFunil(fatosDoContatoDaApi(c), regrasDeCliente) && (
                  <Badge variant="secondary">{t("Cliente")}</Badge>
                )}
                {/* Sem selo "Ativo": era o mesmo selo verde em quase toda linha.
                    A coluna só fala quando há exceção. */}
              </div>
            </TableCell>
            <TableCell className="max-md:ml-auto">
              <div className="flex items-center justify-end gap-0.5">
                {c.conversa ? (
                  <Button variant="ghost" size="icon" className="h-8 w-8 toque:h-11 toque:w-11" asChild>
                    <Link
                      href={`/app/inbox?id=${c.conversa.id}`}
                      title={t("Abrir na tela de Conversas")}
                      aria-label={`${t("Abrir conversa com")} ${displayName(c, t)} ${t("na tela de Conversas")}`}
                    >
                      <ChatCircle size={16} weight="regular" aria-hidden />
                      {c.conversa.unread > 0 && (
                        <span className="sr-only">{c.conversa.unread} {t("sem ler")}</span>
                      )}
                    </Link>
                  </Button>
                ) : c.phone_number ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 toque:h-11 toque:w-11"
                    title={t("Iniciar conversa na tela de Conversas")}
                    aria-label={`${t("Iniciar conversa com")} ${displayName(c, t)} ${t("na tela de Conversas")}`}
                    disabled={abrindo === c.id}
                    onClick={() => void iniciarConversa(c)}
                  >
                    <ChatCircle size={16} weight="regular" aria-hidden />
                  </Button>
                ) : null}
                {/* O MESMO diálogo da ficha. Anonimizado não ganha lápis, como
                    na ficha: o servidor recusa a edição. */}
                {!c.is_anonymized && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 toque:h-11 toque:w-11"
                    title={t("Editar contato")}
                    aria-label={`${t("Editar contato")} ${displayName(c, t)}`}
                    onClick={() => setContatoEmEdicao(c)}
                  >
                    <PencilSimple size={16} weight="regular" aria-hidden />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 toque:h-11 toque:w-11 text-muted-foreground hover:text-error-fg"
                  title={t("Excluir contato")}
                  aria-label={`${t("Excluir contato")} ${displayName(c, t)}`}
                  onClick={() => setAlvo(c)}
                >
                  <Trash size={16} weight="regular" aria-hidden />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>

    <AlertDialog
      open={alvo !== null}
      onOpenChange={(open) => {
        if (!open) {
          setAlvo(null);
          setBloqueio(null);
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {bloqueio ? t("Não é possível excluir este contato") : t("Excluir contato?")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {bloqueio
              ? bloqueio.mensagem
              : alvo
                ? `${t("Isso remove")} ${displayName(alvo, t)} ${t("e a conversa associada, se houver. Esta ação não pode ser desfeita.")}`
                : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {bloqueio && alvo ? (
            <>
              <AlertDialogCancel>{t("Fechar")}</AlertDialogCancel>
              {bloqueio.sugerirJuntar ? (
                <Button asChild variant="outline">
                  <Link href={`/app/contacts/${alvo.id}`}>{t("Abrir ficha")}</Link>
                </Button>
              ) : null}
              <Button asChild>
                <Link href={bloqueio.destino.href}>{t(bloqueio.destino.rotulo)}</Link>
              </Button>
            </>
          ) : (
            <>
              <AlertDialogCancel disabled={del.isPending}>{t("Cancelar")}</AlertDialogCancel>
              <Button
                variant="destructive"
                onClick={() => void confirmarExclusao()}
                disabled={del.isPending}
              >
                {del.isPending ? t("Excluindo…") : t("Excluir")}
              </Button>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {/* Montado só com alvo escolhido: fechar zera o state. */}
    {contatoEmEdicao && (
      <EditContactDialog
        contact={contatoEmEdicao}
        open
        onOpenChange={(aberto) => {
          if (!aberto) setContatoEmEdicao(null);
        }}
        vocabulario={vocabularioDeEtiquetas.data}
      />
    )}
    </>
  );
}
