"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError, corpus, semantics } from "@/lib/api";
import { useAsync } from "@/lib/use-async";
import {
  EPOCHS,
  type Epoch,
  type SemanticConcept,
  type TermDefinition,
} from "@/types/organon";
import { humanize } from "@/lib/vocabulario";
import { Button } from "@/components/ui/panel";
import { Avatar } from "@/components/ui/badges";
import { CAMPO, CAMPO_SERIF, Dialog, Field } from "@/components/ui/dialog";

/**
 * Los formularios de alta rápida.
 *
 * El cuaderno se llena leyendo, no configurando: cada uno pide lo mínimo para
 * que la entrada sea útil y deja el resto para después.
 */

export function useEnvio<T>(onDone: (creado: T) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const enviar = async (accion: () => Promise<T>) => {
    setBusy(true);
    setError(undefined);
    try {
      onDone(await accion());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, enviar };
}

// ---------------------------------------------------------------------------
// Pensador
// ---------------------------------------------------------------------------

export function PhilosopherDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [epoch, setEpoch] = useState<Epoch>("MODERNA");
  const [emoji, setEmoji] = useState("");
  const [summary, setSummary] = useState("");
  const { busy, error, enviar } = useEnvio(() => {
    setName("");
    setEmoji("");
    setSummary("");
    onCreated();
    onClose();
  });

  const puedeGuardar = name.trim().length > 0 && !busy;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nuevo pensador"
      description="Alguien a quien vas a leer o citar."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!puedeGuardar}
            onClick={() =>
              enviar(() =>
                corpus.createPhilosopher({
                  name: name.trim(),
                  epoch,
                  school: null,
                  biographicalSummary: summary.trim() || null,
                  avatarEmoji: emoji.trim() || null,
                }),
              )
            }
          >
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div className="flex items-end gap-3">
          <Field label="Nombre" className="flex-1">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Immanuel Kant"
              className={CAMPO}
              autoFocus
            />
          </Field>
          <Field label="Icono" hint="Opcional">
            <input
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              placeholder="🧭"
              maxLength={4}
              className={`${CAMPO} w-16 text-center text-lg`}
            />
          </Field>
          <div className="pb-[1.35rem]">
            <Avatar name={name || "?"} emoji={emoji} size="lg" />
          </div>
        </div>

        <Field label="Época">
          <select
            value={epoch}
            onChange={(e) => setEpoch(e.target.value as Epoch)}
            className={CAMPO}
          >
            {EPOCHS.map((e) => (
              <option key={e} value={e}>
                {humanize(e)}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="¿Quién fue, en una línea?"
          hint="Como se lo contarías a un amigo. Opcional."
        >
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={3}
            placeholder="Quiso averiguar hasta dónde puede llegar la razón por sí sola."
            className={`${CAMPO_SERIF} resize-y`}
          />
        </Field>

        {error && <p className="text-[12px] text-fallacy-300">{error}</p>}
      </div>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Libro
// ---------------------------------------------------------------------------

export function WorkDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const philosophers = useAsync(() => corpus.listPhilosophers(), [open], { enabled: open });
  const [philosopherId, setPhilosopherId] = useState<number | "">("");
  const [title, setTitle] = useState("");
  const [year, setYear] = useState("");
  const [question, setQuestion] = useState("");
  const { busy, error, enviar } = useEnvio(() => {
    setTitle("");
    setYear("");
    setQuestion("");
    onCreated();
    onClose();
  });

  const autor = philosopherId === "" ? philosophers.data?.[0]?.id : philosopherId;
  const puedeGuardar = title.trim().length > 0 && autor !== undefined && !busy;
  const sinPensadores = philosophers.data?.length === 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nuevo libro"
      description="Una obra que vas a leer y anotar."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!puedeGuardar}
            onClick={() =>
              enviar(() =>
                corpus.createWork({
                  philosopherId: autor!,
                  title: title.trim(),
                  originalYear: year.trim() ? Number(year) : null,
                  philosophicalProblem: question.trim() || null,
                  coreThesis: null,
                  directAdversaryId: null,
                }),
              )
            }
          >
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        {sinPensadores && (
          <p className="rounded border border-accent-500/40 bg-accent-900/40 px-3 py-2 text-[12px] text-accent-300">
            Primero necesitas un pensador. Créalo y vuelve aquí.
          </p>
        )}

        <Field label="Título">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Crítica de la razón pura"
            className={CAMPO_SERIF}
            autoFocus
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Autor">
            <select
              value={autor ?? ""}
              onChange={(e) => setPhilosopherId(Number(e.target.value))}
              className={CAMPO}
              disabled={sinPensadores}
            >
              {philosophers.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.avatarEmoji ? `${p.avatarEmoji} ` : ""}
                  {p.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Año" hint="Aproximado vale">
            <input
              value={year}
              onChange={(e) => setYear(e.target.value.replace(/[^\d-]/g, ""))}
              placeholder="1781"
              inputMode="numeric"
              className={CAMPO}
            />
          </Field>
        </div>

        <Field
          label="¿Cuál es la gran pregunta que intenta responder este libro?"
          hint="Lo más útil que puedes anotar. Te lo recordará todo lo demás."
        >
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={3}
            placeholder="¿Hasta dónde puede conocer la razón sin apoyarse en la experiencia?"
            className={`${CAMPO_SERIF} resize-y`}
          />
        </Field>

        {error && <p className="text-[12px] text-fallacy-300">{error}</p>}
      </div>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Idea o pasaje
// ---------------------------------------------------------------------------

export function PassageDialog({
  open,
  onClose,
  onCreated,
  defaultWorkId,
  defaultText,
  defaultLocator,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  defaultWorkId?: number;
  /** Desde el lector de documentos: la frase seleccionada y su página («pág. 42»). */
  defaultText?: string;
  defaultLocator?: string;
}) {
  const works = useAsync(() => corpus.listWorks(), [open], { enabled: open });
  const [workId, setWorkId] = useState<number | "">("");
  const [text, setText] = useState(defaultText ?? "");
  const [locator, setLocator] = useState(defaultLocator ?? "");
  const [notes, setNotes] = useState("");
  const { busy, error, enviar } = useEnvio(() => {
    setText("");
    setLocator("");
    setNotes("");
    onCreated();
    onClose();
  });

  const libro = workId === "" ? (defaultWorkId ?? works.data?.[0]?.id) : workId;
  const puedeGuardar =
    text.trim().length > 0 && locator.trim().length > 0 && libro !== undefined && !busy;
  const sinLibros = works.data?.length === 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nueva idea"
      description="Un fragmento que quieres guardar, con lo que te sugiere a ti."
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!puedeGuardar}
            onClick={() =>
              enviar(() =>
                corpus.createPassage({
                  workId: libro!,
                  locator: locator.trim(),
                  textContent: text.trim(),
                  pageNumber: numeroDePagina(locator),
                  personalNotes: notes.trim() || null,
                }),
              )
            }
          >
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        {sinLibros && (
          <p className="rounded border border-accent-500/40 bg-accent-900/40 px-3 py-2 text-[12px] text-accent-300">
            Primero necesitas un libro. Créalo y vuelve aquí.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Libro">
            <select
              value={libro ?? ""}
              onChange={(e) => setWorkId(Number(e.target.value))}
              className={CAMPO}
              disabled={sinLibros}
            >
              {works.data?.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.philosopherName} — {w.title}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Página o capítulo" hint="«142», «Cap. III», «AT VII 40»">
            <input
              value={locator}
              onChange={(e) => setLocator(e.target.value)}
              placeholder="142"
              className={`${CAMPO} font-mono`}
            />
          </Field>
        </div>

        <Field label="Cita o resumen del párrafo" hint="Lo que dice el texto.">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="Copia la frase tal cual, o resúmela con tus palabras."
            className={`${CAMPO_SERIF} resize-y`}
            autoFocus
          />
        </Field>

        <Field
          label="Tus notas"
          hint="Lo que piensas tú. Se guarda aparte de la cita a propósito: mezclarlas es la vía rápida a atribuirle al autor cosas que no dijo."
        >
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Esto me recuerda a…  /  No me convence porque…"
            className={`${CAMPO_SERIF} resize-y`}
          />
        </Field>

        {error && <p className="text-[12px] text-fallacy-300">{error}</p>}
      </div>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Palabra del glosario
// ---------------------------------------------------------------------------

/** El tope de `semantic_concept.term` en el backend. */
export const TERMINO_MAX = 120;

export function TermDialog({
  open,
  onClose,
  onCreated,
  defaultTerm,
  defaultPhilosopherId,
  defaultWorkId,
  definicion,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (definicion: TermDefinition) => void;
  /** Desde el lector: la palabra seleccionada, y el autor y el libro que se leen. */
  defaultTerm?: string;
  defaultPhilosopherId?: number;
  defaultWorkId?: number;
  /**
   * Lo ya anotado que se corrige. La palabra queda fija: es de todos los autores
   * que la usan, y se corrige aparte. Solo se lee al montar.
   */
  definicion?: TermDefinition;
}) {
  const philosophers = useAsync(() => corpus.listPhilosophers(), [open], { enabled: open });
  const works = useAsync(() => corpus.listWorks(), [open], { enabled: open });
  const concepts = useAsync(() => semantics.listConcepts(), [open], { enabled: open });
  const listaId = useId();
  const [term, setTerm] = useState(definicion?.term ?? defaultTerm ?? "");
  const [philosopherId, setPhilosopherId] = useState<number | "">(
    definicion?.philosopherId ?? defaultPhilosopherId ?? "",
  );
  const [workId, setWorkId] = useState<number | "">(definicion?.workId ?? defaultWorkId ?? "");
  const [definition, setDefinition] = useState(definicion?.operationalDefinition ?? "");
  const [notes, setNotes] = useState(definicion?.notes ?? "");
  const { busy, error, enviar } = useEnvio<TermDefinition>((guardada) => {
    setTerm("");
    setDefinition("");
    setNotes("");
    onCreated(guardada);
    onClose();
  });

  const palabra = term.trim();
  const autor =
    philosopherId === ""
      ? philosophers.data?.[0]
      : philosophers.data?.find((p) => p.id === philosopherId);
  // El backend no comprueba que el libro sea del autor: solo se ofrecen los suyos.
  const libros = works.data?.filter((w) => w.philosopherId === autor?.id) ?? [];
  const libro = libros.find((w) => w.id === workId);
  const existente = concepts.data?.find((c) => mismaPalabra(c.term, palabra));

  const demasiadoLarga = palabra.length > TERMINO_MAX;
  const sinPensadores = philosophers.data?.length === 0;
  const puedeGuardar =
    palabra.length > 0 &&
    !demasiadoLarga &&
    definition.trim().length > 0 &&
    autor !== undefined &&
    // Hasta que lleguen los libros no se sabe si el propuesto es de este autor.
    works.data !== undefined &&
    !busy;

  const guardar = async () => {
    const concepto = definicion
      ? { id: definicion.conceptId, term: definicion.term }
      : await buscarOCrearConcepto(palabra);
    const cuerpo = {
      conceptId: concepto.id,
      philosopherId: autor!.id,
      workId: libro?.id ?? null,
      operationalDefinition: definition.trim(),
      notes: notes.trim() || null,
    };
    try {
      return definicion
        ? await semantics.updateDefinition(definicion.id, cuerpo)
        : await semantics.createDefinition(cuerpo);
    } catch (e) {
      // Solo cabe una definición por palabra, autor y libro, y el aviso del
      // servidor habla de restricciones del esquema: aquí se dice qué pasa.
      if (e instanceof ApiError && e.status === 409) {
        throw new Error(
          libro
            ? `Ya tienes anotado qué entiende ${autor!.name} por «${concepto.term}» en «${libro.title}».`
            : `Ya tienes anotado qué entiende ${autor!.name} por «${concepto.term}» en general. Elige un libro si ahí la usa con otro sentido.`,
        );
      }
      throw e;
    }
  };

  const fallo = error ?? philosophers.error ?? works.error;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={definicion ? `Corregir «${definicion.term}»` : "Anotar una palabra"}
      description={
        definicion
          ? "Cambia lo que anotaste de este autor. Lo de los demás no se toca."
          : "Qué entiende un autor cuando la usa. Otros pueden entender otra cosa."
      }
      wide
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
        {sinPensadores && (
          <p className="rounded border border-accent-500/40 bg-accent-900/40 px-3 py-2 text-[12px] text-accent-300">
            Primero necesitas un pensador. Créalo y vuelve aquí.
          </p>
        )}

        {!definicion && (
          <>
            <Field
              label="Palabra"
              hint={
                demasiadoLarga
                  ? `Es demasiado largo: deja solo la palabra o la expresión (${TERMINO_MAX} caracteres como mucho).`
                  : existente
                    ? `«${existente.term}» ya está en tu glosario: esto se añade a lo que tienes anotado.`
                    : undefined
              }
            >
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Sustancia"
                list={listaId}
                className={CAMPO_SERIF}
                autoFocus={!defaultTerm}
              />
            </Field>
            <datalist id={listaId}>
              {concepts.data?.map((c) => (
                <option key={c.id} value={c.term} />
              ))}
            </datalist>
          </>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Autor">
            <select
              value={autor?.id ?? ""}
              onChange={(e) => {
                setPhilosopherId(Number(e.target.value));
                setWorkId("");
              }}
              className={CAMPO}
              disabled={sinPensadores}
            >
              {philosophers.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.avatarEmoji ? `${p.avatarEmoji} ` : ""}
                  {p.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Libro" hint="Opcional. Elígelo si es ahí donde le da ese sentido.">
            <select
              value={libro?.id ?? ""}
              onChange={(e) => setWorkId(e.target.value ? Number(e.target.value) : "")}
              className={CAMPO}
              disabled={sinPensadores}
            >
              <option value="">En general, en toda su obra</option>
              {libros.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="¿Qué entiende por esta palabra?" hint="Lo que quiere decir el autor.">
          <textarea
            value={definition}
            onChange={(e) => setDefinition(e.target.value)}
            rows={4}
            placeholder="Lo que existe de tal modo que no necesita de ninguna otra cosa para existir."
            className={`${CAMPO_SERIF} resize-y`}
            autoFocus={!!defaultTerm || !!definicion}
          />
        </Field>

        <Field label="Tus notas" hint="Lo que piensas tú. Opcional.">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="No es lo mismo que entiende…"
            className={`${CAMPO_SERIF} resize-y`}
          />
        </Field>

        {fallo && <p className="text-[12px] text-fallacy-300">{fallo}</p>}
      </div>
    </Dialog>
  );
}

/** El mismo criterio que el backend: distingue tildes, pero no mayúsculas. */
function mismaPalabra(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/**
 * La lista se pide al guardar y no se usa la que se cargó al abrir: si un
 * intento anterior creó la palabra y falló en la definición, el siguiente tiene
 * que encontrarla en vez de chocar con ella.
 */
async function buscarOCrearConcepto(term: string): Promise<SemanticConcept> {
  const conceptos = await semantics.listConcepts();
  const existente = conceptos.find((c) => mismaPalabra(c.term, term));
  return existente ?? semantics.createConcept({ term, description: null });
}

/** «142», «p. 142» o «pág. 142» dan 142. Cualquier otra referencia no lleva número de página. */
function numeroDePagina(locator: string): number | null {
  const encontrado = /^(?:p(?:ág|ag)?\.?\s*)?(\d+)$/i.exec(locator.trim());
  return encontrado ? Number(encontrado[1]) : null;
}
