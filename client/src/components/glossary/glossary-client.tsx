"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Columns3, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { semantics } from "@/lib/api";
import { useAsync } from "@/lib/use-async";
import { useCorpusVersion, useRefrescarCorpus } from "@/lib/corpus-refresh";
import { cn } from "@/lib/cn";
import { Button, EmptyState, ErrorState, PageHeader } from "@/components/ui/panel";
import { TermDialog } from "@/components/create/create-dialogs";
import { BorrarDialog, PalabraDialog } from "@/components/glossary/term-dialogs";
import type { ConceptComparison, TermDefinition } from "@/types/organon";

/** Lo que se está corrigiendo o borrando: la palabra entera o lo que entiende un autor. */
type Accion =
  | { tipo: "corregir-palabra" | "borrar-palabra"; palabra: ConceptComparison }
  | { tipo: "corregir-lectura" | "borrar-lectura"; lectura: TermDefinition };

export function GlossaryClient() {
  const router = useRouter();
  const params = useSearchParams();
  const initial = params.get("conceptId");

  const [anotando, setAnotando] = useState(false);
  const [accion, setAccion] = useState<Accion>();
  const [borrada, setBorrada] = useState<number>();
  const corpusVersion = useCorpusVersion();
  const refrescar = useRefrescarCorpus();
  const concepts = useAsync(() => semantics.listConcepts(), [corpusVersion]);
  const [picked, setPicked] = useState<number | undefined>(
    initial ? Number(initial) : undefined,
  );

  // Mientras no se elija nada manda el primer concepto del glosario. Derivarlo
  // en vez de fijarlo con un efecto evita un render encadenado en cada carga.
  // La recién borrada se aparta ya: pedirla mientras llega la lista nueva daría un 404.
  const palabras = concepts.data?.filter((c) => c.id !== borrada);
  const conceptId = picked ?? palabras?.[0]?.id;

  const comparison = useAsync(
    () => semantics.compareConcept(conceptId!),
    [conceptId, corpusVersion],
    { enabled: conceptId !== undefined },
  );

  if (concepts.error) {
    return (
      <div className="p-6">
        <ErrorState message={concepts.error} />
      </div>
    );
  }

  const readings = comparison.data?.readings ?? [];
  // Un autor puede dar un sentido en general y otro en un libro: cuenta una vez.
  const autores = new Set(readings.map((r) => r.philosopherId)).size;
  const cerrar = () => setAccion(undefined);

  const cabecera = (
    <>
      <PageHeader
        title="La misma palabra, significados distintos"
        subtitle="Cuando dos filósofos discuten, a veces no se contradicen: es que llaman igual a cosas distintas. Aquí se ve de un vistazo."
        actions={
          <Button variant="primary" onClick={() => setAnotando(true)}>
            <Plus className="size-3.5" />
            Anotar palabra
          </Button>
        }
      />
      <TermDialog
        open={anotando}
        onClose={() => setAnotando(false)}
        onCreated={(definicion) => {
          setPicked(definicion.conceptId);
          refrescar();
        }}
      />

      {accion?.tipo === "corregir-palabra" && (
        <PalabraDialog palabra={accion.palabra} onClose={cerrar} onGuardada={refrescar} />
      )}
      {accion?.tipo === "corregir-lectura" && (
        <TermDialog open definicion={accion.lectura} onClose={cerrar} onCreated={refrescar} />
      )}
      {accion?.tipo === "borrar-palabra" && (
        <BorrarDialog
          title={`Borrar «${accion.palabra.term}»`}
          onClose={cerrar}
          borrar={() => semantics.removeConcept(accion.palabra.conceptId)}
          onBorrado={() => {
            setBorrada(accion.palabra.conceptId);
            setPicked(undefined);
            // Si se llegó por un enlace a esta palabra, recargar no debe volver a ella.
            if (initial) router.replace("/glossary");
            refrescar();
          }}
        >
          {accion.palabra.readings.length === 0
            ? "La palabra desaparecerá de tu glosario."
            : accion.palabra.readings.length === 1
              ? `Se borrará también lo que anotaste de ${accion.palabra.readings[0].philosopherName}.`
              : `Se borrarán también las ${accion.palabra.readings.length} definiciones que has anotado.`}
        </BorrarDialog>
      )}
      {accion?.tipo === "borrar-lectura" && (
        <BorrarDialog
          title={`Borrar lo que entiende ${ambito(accion.lectura)}`}
          onClose={cerrar}
          borrar={() => semantics.removeDefinition(accion.lectura.id)}
          onBorrado={refrescar}
        >
          Se borrará esta definición de «{accion.lectura.term}». La palabra y sus demás definiciones
          se quedan.
        </BorrarDialog>
      )}
    </>
  );

  // Sin palabras no hay nada que elegir ni comparar: ni la barra de conceptos
  // ni un `conceptId` heredado de la URL tienen sentido.
  if (palabras?.length === 0) {
    return (
      <div className="flex min-h-screen flex-col">
        {cabecera}
        <div className="flex-1 p-6">
          <EmptyState
            title="Todavía no hay ninguna palabra en tu glosario."
            hint="Anota la primera y verás aquí, en columnas, qué entiende cada autor por la misma palabra."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      {cabecera}

      <div className="flex flex-wrap gap-1.5 border-b border-ink-800 px-6 py-3">
        {palabras?.map((concept) => (
          <button
            key={concept.id}
            onClick={() => setPicked(concept.id)}
            className={cn(
              "rounded border px-3 py-1.5 text-xs transition-colors",
              concept.id === conceptId
                ? "border-term-500/50 bg-term-900 text-term-300"
                : "border-ink-700 text-ink-400 hover:border-ink-600 hover:text-ink-200",
            )}
          >
            <span className="font-serif">{concept.term}</span>
            <span className="ml-1.5 font-mono text-[10px] text-ink-500">
              {concept.definitionCount}
            </span>
          </button>
        ))}
      </div>

      <div className="flex-1 p-6">
        {(!concepts.data || comparison.loading) && (
          <p className="text-sm text-ink-500">Cargando…</p>
        )}

        {comparison.error && <ErrorState message={comparison.error} />}

        {comparison.data && (
          <>
            <div className="mb-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h2 className="min-w-0 break-words font-serif text-2xl text-ink-50">
                  {comparison.data.term}
                </h2>
                <div className="flex items-center gap-0.5">
                  <BotonIcono
                    etiqueta={`Corregir la palabra «${comparison.data.term}»`}
                    onClick={() =>
                      setAccion({ tipo: "corregir-palabra", palabra: comparison.data! })
                    }
                  >
                    <Pencil className="size-3.5" />
                  </BotonIcono>
                  <BotonIcono
                    etiqueta={`Borrar la palabra «${comparison.data.term}»`}
                    peligro
                    onClick={() => setAccion({ tipo: "borrar-palabra", palabra: comparison.data! })}
                  >
                    <Trash2 className="size-3.5" />
                  </BotonIcono>
                </div>
              </div>
              {comparison.data.description && (
                <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-ink-400">
                  {comparison.data.description}
                </p>
              )}
              {readings.length > 0 && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded border border-fallacy-500/30 bg-fallacy-900/25 px-2.5 py-1 text-[11px] text-fallacy-300">
                  <TriangleAlert className="size-3" />
                  {autores}{" "}
                  {autores === 1
                    ? "autor lo entiende a su manera"
                    : "autores lo entienden de forma distinta"}
                </p>
              )}
            </div>

            {readings.length === 0 ? (
              <EmptyState title="Todavía nadie ha anotado qué entiende por esta palabra." />
            ) : (
              <div
                className="grid gap-4"
                style={{
                  gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, 20rem), 1fr))`,
                }}
              >
                {readings.map((reading) => (
                  <article
                    key={reading.id}
                    className="flex flex-col rounded-lg border border-ink-800 bg-ink-900/60"
                  >
                    <header className="flex items-start justify-between gap-2 border-b border-ink-800 bg-ink-850/60 px-4 py-3">
                      <div className="min-w-0">
                        <h3 className="font-serif text-[15px] text-ink-50">
                          {reading.philosopherName}
                        </h3>
                        {reading.workTitle && (
                          <p className="mt-0.5 text-[11px] italic text-ink-500">
                            {reading.workTitle}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <BotonIcono
                          etiqueta={`Corregir lo que entiende ${ambito(reading)}`}
                          onClick={() => setAccion({ tipo: "corregir-lectura", lectura: reading })}
                        >
                          <Pencil className="size-3.5" />
                        </BotonIcono>
                        <BotonIcono
                          etiqueta={`Borrar lo que entiende ${ambito(reading)}`}
                          peligro
                          onClick={() => setAccion({ tipo: "borrar-lectura", lectura: reading })}
                        >
                          <Trash2 className="size-3.5" />
                        </BotonIcono>
                      </div>
                    </header>

                    <div className="flex-1 px-4 py-3.5">
                      <p className="prose-source text-[13.5px] leading-relaxed text-ink-100">
                        {reading.operationalDefinition}
                      </p>
                    </div>

                    {reading.notes && (
                      <footer className="border-t border-ink-800 px-4 py-2.5">
                        <p className="text-[11.5px] italic leading-relaxed text-ink-400">
                          {reading.notes}
                        </p>
                      </footer>
                    )}
                  </article>
                ))}
              </div>
            )}

            <p className="mt-6 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-600">
              <Columns3 className="mt-px size-3.5 shrink-0" />
              Cada definición queda atada a su autor y a su libro. Mientras lees,
              el panel de la derecha te muestra sola la que corresponde.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** De quién es una definición; un autor puede tener una general y otra por libro. */
function ambito(lectura: TermDefinition): string {
  return lectura.workTitle
    ? `${lectura.philosopherName} en ${lectura.workTitle}`
    : lectura.philosopherName;
}

function BotonIcono({
  etiqueta,
  peligro,
  onClick,
  children,
}: {
  etiqueta: string;
  peligro?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      className={cn(
        "rounded p-1.5 text-ink-500 transition-colors hover:bg-ink-800",
        peligro ? "hover:text-fallacy-300" : "hover:text-ink-100",
      )}
    >
      {children}
    </button>
  );
}
