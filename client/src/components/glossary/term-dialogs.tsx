"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError, semantics } from "@/lib/api";
import type { ConceptComparison, SemanticConcept } from "@/types/organon";
import { Button } from "@/components/ui/panel";
import { CAMPO_SERIF, Dialog, Field } from "@/components/ui/dialog";
import { TERMINO_MAX, useEnvio } from "@/components/create/create-dialogs";

/**
 * Corregir y borrar en el glosario. Se montan al abrirse, así que cada apertura
 * parte de lo guardado y no de lo que se dejó a medias la vez anterior.
 */

/** Corrige cómo se escribe la palabra, para todos los autores que la usan. */
export function PalabraDialog({
  palabra,
  onClose,
  onGuardada,
}: {
  palabra: ConceptComparison;
  onClose: () => void;
  onGuardada: () => void;
}) {
  const [term, setTerm] = useState(palabra.term);
  const { busy, error, enviar } = useEnvio<SemanticConcept>(() => {
    onGuardada();
    onClose();
  });

  const nueva = term.trim();
  const demasiadoLarga = nueva.length > TERMINO_MAX;
  const puedeGuardar =
    nueva.length > 0 && !demasiadoLarga && nueva !== palabra.term && !busy;

  const guardar = async () => {
    try {
      return await semantics.updateConcept(palabra.conceptId, {
        term: nueva,
        description: palabra.description,
      });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        throw new Error(`«${nueva}» ya está en tu glosario como otra palabra.`);
      }
      throw e;
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Corregir la palabra"
      description="Cambia cómo se escribe para todos los autores. Sus definiciones no se tocan."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!puedeGuardar} onClick={() => enviar(guardar)}>
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <Field
          label="Palabra"
          hint={
            demasiadoLarga
              ? `Es demasiado largo: deja solo la palabra o la expresión (${TERMINO_MAX} caracteres como mucho).`
              : undefined
          }
        >
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            className={CAMPO_SERIF}
            autoFocus
          />
        </Field>
        {error && <p className="text-[12px] text-fallacy-300">{error}</p>}
      </div>
    </Dialog>
  );
}

/** Pide confirmación: lo escrito a mano no se recupera. */
export function BorrarDialog({
  title,
  children,
  onClose,
  borrar,
  onBorrado,
}: {
  title: string;
  /** Qué se pierde y qué se queda. */
  children: React.ReactNode;
  onClose: () => void;
  borrar: () => Promise<void>;
  onBorrado: () => void;
}) {
  const { busy, error, enviar } = useEnvio<void>(() => {
    onBorrado();
    onClose();
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => enviar(borrar)}>
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Borrar
          </Button>
        </>
      }
    >
      <p className="text-[13px] leading-relaxed text-ink-200">{children}</p>
      <p className="mt-2 text-[12px] text-ink-500">No se puede deshacer.</p>
      {error && <p className="mt-3 text-[12px] text-fallacy-300">{error}</p>}
    </Dialog>
  );
}
