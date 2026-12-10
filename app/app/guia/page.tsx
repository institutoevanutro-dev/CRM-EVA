import type { Metadata } from "next";
import Link from "next/link";

import { CabecalhoDaPagina } from "@/components/shell/CabecalhoDaPagina";
import { Sanfona } from "@/components/ui/sanfona";
import { requireAuth } from "@/lib/auth/server";
import { cn } from "@/lib/utils";

import { guiaNoIdioma, type Guia, type Passo, type QuemFaz } from "./conteudo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guia do CRM" };

/**
 * O passo a passo do CRM, só leitura e estático: sem banco, sem API. Todo papel
 * logado lê (`requireAuth`, sem `requireRole`).
 *
 * Capítulos em cima, conteúdo embaixo, passos em sanfona (regra do André). O
 * capítulo vai no endereço (`?cap=`), e não em estado: o link de um capítulo
 * pode ser mandado a quem está aprendendo, e a página não precisa de JS.
 * Abrir um passo fecha o outro pelo `name` do `<details>`, nativo do navegador.
 */
export default async function GuiaPage({ searchParams }: { searchParams: Promise<{ cap?: string }> }) {
  const [{ cap }, user] = await Promise.all([searchParams, requireAuth()]);
  const guia = guiaNoIdioma(user.idioma);
  // Capítulo desconhecido (link velho, digitado errado) abre o primeiro.
  const capitulo = guia.capitulos.find((c) => c.id === cap) ?? guia.capitulos[0]!;

  return (
    <div className="flex flex-col gap-6">
      <CabecalhoDaPagina titulo={guia.tela.titulo} descricao={guia.tela.descricao} />

      <nav aria-label={guia.tela.capitulos} className="max-w-full overflow-x-auto">
        <ol className="flex gap-1 pb-1 lg:flex-wrap">
          {guia.capitulos.map((c, i) => {
            const atual = c.id === capitulo.id;
            return (
              <li key={c.id} className="shrink-0">
                <Link
                  href={{ pathname: "/app/guia", query: { cap: c.id } }}
                  aria-current={atual ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg border px-3 text-sm font-medium transition-colors",
                    atual
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:bg-muted",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid h-6 w-6 place-items-center rounded-full text-xs font-semibold",
                      atual ? "bg-gold text-primary" : "bg-muted text-text-muted",
                    )}
                  >
                    {i + 1}
                  </span>
                  {c.titulo}
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>

      <section aria-labelledby="capitulo-do-guia" className="flex max-w-3xl flex-col gap-4">
        <div className="space-y-1">
          <h2 id="capitulo-do-guia" className="text-xl font-semibold">
            {capitulo.titulo}
          </h2>
          <p className="text-sm text-text-muted">{capitulo.resumo}</p>
          {capitulo.quem ? <p className="text-sm font-medium">{capitulo.quem}</p> : null}
        </div>

        {capitulo.rota ? <Rota guia={guia} rota={capitulo.rota} nota={capitulo.notaDaRota} /> : null}

        <div className="space-y-2">
          {capitulo.passos.map((p, i) => (
            <Sanfona
              key={p.id}
              name="passo-do-guia"
              className="bg-card"
              classeDoConteudo="space-y-3 px-4 pb-4 text-sm"
              titulo={
                <>
                  <span className="mr-2 text-text-muted">{i + 1}.</span>
                  {p.titulo}
                </>
              }
            >
              <ConteudoDoPasso guia={guia} passo={p} />
            </Sanfona>
          ))}
        </div>
      </section>

      <p className="max-w-3xl text-xs text-text-muted">{guia.tela.conferido}</p>
    </div>
  );
}

/** `**rótulo**` sai em negrito. É a única marcação do texto (ver `conteudo.ts`). */
function Texto({ de }: { de: string }) {
  return <>{de.split("**").map((parte, i) => (i % 2 ? <strong key={i}>{parte}</strong> : parte))}</>;
}

function ConteudoDoPasso({ guia, passo }: { guia: Guia; passo: Passo }) {
  const t = guia.tela;
  return (
    <>
      <p className="text-text-muted">
        <span className="font-medium text-foreground">{t.quemPode}:</span> {passo.quem}
      </p>
      <p>
        <span className="font-semibold">{t.paraQueServe}:</span> <Texto de={passo.paraQueServe} />
      </p>
      {passo.ondeClicar ? (
        <p>
          <span className="font-semibold">{t.ondeClicar}:</span> <Texto de={passo.ondeClicar} />
        </p>
      ) : null}
      {passo.antes?.map((a, i) => (
        <p key={i}>
          <Texto de={a} />
        </p>
      ))}
      {passo.passos?.length ? (
        <ol className="list-decimal space-y-1 pl-5">
          {passo.passos.map((s, i) => (
            <li key={i}>
              <Texto de={s} />
            </li>
          ))}
        </ol>
      ) : null}
      {passo.itens?.length ? (
        <dl className="space-y-2">
          {passo.itens.map((it) => (
            <div key={it.termo}>
              <dt className="font-semibold">
                <Texto de={it.termo} />
              </dt>
              <dd className="text-text-muted">
                <Texto de={it.texto} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {passo.depois ? (
        <p>
          <span className="font-semibold">{t.depois}:</span> <Texto de={passo.depois} />
        </p>
      ) : null}
      {passo.cuidado ? (
        <p className="rounded-md border border-warning-border bg-warning-bg p-3">
          <span className="font-semibold">{t.cuidado}:</span> <Texto de={passo.cuidado} />
        </p>
      ) : null}
    </>
  );
}

const COR_DE_QUEM: Record<QuemFaz, string> = {
  sistema: "bg-primary text-primary-foreground",
  equipe: "bg-gold/25 text-foreground",
  paciente: "bg-muted text-foreground",
};

function Rota({ guia, rota, nota }: { guia: Guia; rota: NonNullable<Guia["capitulos"][number]["rota"]>; nota?: string }) {
  return (
    <>
      <ol className="space-y-2">
        {rota.map((r, i) => (
          <li key={i} className="flex gap-3 rounded-md border border-border bg-card p-3 text-sm">
            <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
              {i + 1}
            </span>
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">{r.titulo}</p>
              <p>
                <Texto de={r.texto} />
              </p>
              <p className="flex flex-wrap items-center gap-2 text-xs">
                <span className={cn("rounded-full px-2 py-0.5 font-medium", COR_DE_QUEM[r.quem])}>{guia.tela.quemFaz[r.quem]}</span>
                {r.capitulo ? (
                  <Link className="underline underline-offset-2" href={{ pathname: "/app/guia", query: { cap: r.capitulo } }}>
                    {guia.tela.verCapitulo} {guia.capitulos.find((c) => c.id === r.capitulo)?.titulo}
                  </Link>
                ) : null}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {nota ? <p className="text-sm text-text-muted">{nota}</p> : null}
    </>
  );
}
