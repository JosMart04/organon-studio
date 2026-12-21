"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookMarked, BookPlus, Bot, Loader2, Quote, SquarePlus, X } from "lucide-react";
import { semantics } from "@/lib/api";
import type { ResolvedTerm } from "@/types/organon";
import { humanize } from "@/components/ui/badges";
import { usePosicionMenu } from "@/components/reader/use-posicion-menu";

/**
 * Menú flotante sobre el texto seleccionado, con los gestos que se hacen de
 * verdad mientras se lee: guardar el fragmento, convertir la frase en premisa,
 * preguntar qué significa ese término en boca de este autor o pedir ayuda al
 * asistente.
 *
 * Cada acción aparece solo si tiene con qué trabajar: sin libro no hay premisa
 * ni término que buscar, y un pasaje ya guardado no se vuelve a guardar.
 */
export function SelectionMenu({
  text,
  x,
  y,
  alto,
  workId,
  philosopherId,
  passageId,
  onGuardar,
  onAnotar,
  onPreguntar,
  onClose,
}: {
  text: string;
  x: number;
  y: number;
  alto: number;
  workId?: number;
  philosopherId?: number;
  passageId?: number;
  onGuardar?: () => void;
  /** Se ofrece al buscar el término, si este autor todavía no lo tiene anotado. */
  onAnotar?: () => void;
  onPreguntar?: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const menuRef = usePosicionMenu(x, y, alto);
  const [lookup, setLookup] = useState<ResolvedTerm>();
  const [looking, setLooking] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [lookupError, setLookupError] = useState<string>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const createPremise = () => {
    if (workId === undefined) return;
    const params = new URLSearchParams({ workId: String(workId), statement: text });
    if (passageId !== undefined) params.set("passageId", String(passageId));
    router.push(`/arguments/builder?${params}`);
  };

  const resolveTerm = async () => {
    if (philosopherId === undefined) return;
    setLooking(true);
    setNotFound(false);
    setLookupError(undefined);
    try {
      const result = await semantics.resolve(text, philosopherId, workId);
      if (result.scope === "SIN_DEFINICION" && result.rivalReadings.length === 0) {
        setNotFound(true);
      } else {
        setLookup(result);
      }
    } catch (e) {
      // No haber podido mirar no es lo mismo que no estar: ofrecer anotarla
      // aquí invitaría a repetir una palabra que quizá ya existe.
      setLookupError(e instanceof Error ? e.message : String(e));
    } finally {
      setLooking(false);
    }
  };

  const boton =
    "flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-medium text-ink-200 transition-colors hover:bg-ink-700";

  const anotar = onAnotar && (
    <button
      onClick={onAnotar}
      onMouseDown={(e) => e.preventDefault()}
      className="flex shrink-0 items-center gap-1.5 rounded border border-term-500/50 bg-term-900 px-2 py-1 text-[11px] font-medium text-term-300 transition-colors hover:bg-term-500/20"
    >
      <BookPlus className="size-3.5" />
      Anotarla
    </button>
  );

  return (
    <div
      ref={menuRef}
      className="absolute left-0 top-0 z-20 w-max max-w-[min(100%-1rem,34rem)]"
      // Soltar el ratón sobre el menú no debe volver a calcular la selección.
      onMouseUp={(e) => e.stopPropagation()}
    >
      <div className="rounded-lg border border-ink-600 bg-ink-800 shadow-xl shadow-black/50">
        <div
          className="flex flex-wrap items-center gap-0.5 p-1"
          // Sin esto, pulsar un botón borra la selección antes del clic.
          onMouseDown={(e) => e.preventDefault()}
        >
          {onGuardar && (
            <button onClick={onGuardar} className={`${boton} hover:text-accent-300`}>
              <Quote className="size-3.5" />
              Guardar como idea
            </button>
          )}
          {workId !== undefined && (
            <button onClick={createPremise} className={`${boton} hover:text-accent-300`}>
              <SquarePlus className="size-3.5" />
              Crear premisa
            </button>
          )}
          {philosopherId !== undefined && (
            <button
              onClick={resolveTerm}
              disabled={looking}
              className={`${boton} hover:text-term-300 disabled:opacity-50`}
            >
              {looking ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <BookMarked className="size-3.5" />
              )}
              Ver término
            </button>
          )}
          {onPreguntar && (
            <button onClick={onPreguntar} className={`${boton} hover:text-accent-300`}>
              <Bot className="size-3.5" />
              Preguntar al asistente
            </button>
          )}
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded px-1.5 py-1.5 text-ink-500 transition-colors hover:bg-ink-700 hover:text-ink-200"
          >
            <X className="size-3.5" />
          </button>
        </div>

        {notFound && (
          <div className="flex items-center justify-between gap-3 border-t border-ink-700 px-3 py-2">
            <p className="text-[11px] text-ink-500">«{truncate(text)}» no está en el glosario.</p>
            {anotar}
          </div>
        )}

        {lookupError && (
          <p className="border-t border-ink-700 px-3 py-2 text-[11px] text-fallacy-300">
            No he podido mirar el glosario: {lookupError}
          </p>
        )}

        {lookup && (
          <div className="max-h-64 space-y-2 overflow-y-auto border-t border-ink-700 p-3">
            {lookup.definition ? (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-ink-500">
                  {lookup.definition.philosopherName} · {humanize(lookup.scope)}
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-100">
                  {lookup.definition.operationalDefinition}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] text-ink-500">
                  Este autor no fija el término, pero otros sí:
                </p>
                {anotar}
              </div>
            )}

            {lookup.rivalReadings.length > 0 && (
              <div className="space-y-1.5 border-t border-ink-700 pt-2">
                <p className="text-[10px] uppercase tracking-wider text-fallacy-300">
                  Lecturas rivales
                </p>
                {lookup.rivalReadings.map((rival) => (
                  <div key={rival.id}>
                    <p className="text-[10px] text-ink-400">{rival.philosopherName}</p>
                    <p className="text-[11.5px] leading-relaxed text-ink-300">
                      {truncate(rival.operationalDefinition, 130)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function truncate(value: string, max = 40) {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}
