import { Skeleton } from "@/components/ui/skeleton";

/**
 * O aviso de "carregando" de uma página ou seção inteira: blocos cinza, um só
 * jeito em todas as telas. O rótulo é para quem usa leitor de tela e não vê os
 * blocos; por isso só o conjunto é `status`, e cada bloco é enfeite.
 */
export function CarregandoEmBlocos({ rotulo, blocos = 3 }: { rotulo: string; blocos?: number }) {
  return (
    <div role="status" aria-label={rotulo} className="space-y-2">
      {Array.from({ length: blocos }, (_, i) => (
        <Skeleton key={i} role="presentation" className="h-16 w-full" />
      ))}
    </div>
  );
}
