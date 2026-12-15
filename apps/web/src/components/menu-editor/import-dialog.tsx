"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { importMenuAction, proposeMenuImportAction } from "@/app/panel/carta/import-actions";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { useReturnFocus } from "@/components/common/use-return-focus";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import {
  UnreadablePhotoError,
  addPhotos,
  browserPhotoPreparer,
  isAcceptedPhoto,
  reducePhotos,
  unreadablePhotoMessage,
} from "@/lib/menu-editor/import-images";
import {
  DISCARD_TEXT,
  DISCARD_TITLE,
  IMPORT_CANCELLED,
  IMPORT_MAX_PHOTOS_NOTICE,
  IMPORT_PHOTOS_TOO_BIG,
  REPLACE_CONFIRM_LABEL,
  REPLACE_KEEP_NOTE,
  REPLACE_TITLE,
  importErrorMessage,
  importingLine,
  replaceWarning,
  resultToast,
  type MenuCounts,
} from "@/lib/menu-editor/import-messages";
import {
  addCategory,
  addDish,
  categoryNameId,
  countReview,
  createKeyGenerator,
  dishNameId,
  firstErrorFieldId,
  isEdited,
  pressImport,
  removeCategory,
  removeDish,
  restoreCategory,
  restoreDish,
  reviewFromProposal,
  type ImportActionInput,
  type ReviewErrors,
  type ReviewState,
} from "@/lib/menu-editor/import-review";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import type { AllergenOption } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

import { ImportReviewStep } from "./import-review-step";
import { ImportUploadStep, type PhotoItem } from "./import-upload-step";
import { UNDO_DURATION } from "./use-menu-state";

type Step = "subir" | "leyendo" | "revisar";

const REVIEW_CONTENT_CLASSES =
  "flex max-h-[90dvh] min-h-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-[720px] sm:p-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none";

/**
 * «Importar desde foto» (solo admin): subir fotos → leer con IA → revisar → confirmar la
 * SUSTITUCIÓN de la carta. Hasta la confirmación final no se guarda ni se borra nada; cerrar
 * el diálogo en cualquier paso lo descarta todo sin llamar a la API de escritura.
 */
export function ImportDialog({
  businessId,
  open,
  onOpenChange,
  allergens,
  enabledLanguages,
  currentCounts,
  onImported,
}: {
  businessId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allergens: readonly AllergenOption[];
  /** Idiomas activos del negocio. */
  enabledLanguages: readonly AppLanguage[];
  /** Categorías y platos que hoy tiene la carta (ya cargados en la página); `null` si no se conocen. */
  currentCounts: MenuCounts | null;
  onImported?: () => void;
}) {
  const returnFocus = useReturnFocus(open);
  const [wide, setWide] = useState(false);
  const [locked, setLocked] = useState(false);
  const closeGuard = useRef<(() => boolean) | null>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return onOpenChange(true);
        if (locked) return;
        // En la revisión con ediciones se pregunta antes de cerrar.
        if (closeGuard.current && !closeGuard.current()) return;
        onOpenChange(false);
      }}
    >
      <DialogContent
        className={cn("sm:max-w-[560px]", wide && REVIEW_CONTENT_CLASSES)}
        showCloseButton={!locked}
        onCloseAutoFocus={returnFocus}
        onInteractOutside={(event) => {
          if (locked) event.preventDefault();
        }}
      >
        {open ? (
          <ImportFlow
            businessId={businessId}
            allergens={allergens}
            enabledLanguages={enabledLanguages}
            currentCounts={currentCounts}
            onClose={() => onOpenChange(false)}
            onImported={onImported}
            onLayout={setWide}
            onLocked={setLocked}
            registerCloseGuard={(guard) => {
              closeGuard.current = guard;
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ImportFlow({
  businessId,
  allergens,
  enabledLanguages,
  currentCounts,
  onClose,
  onImported,
  onLayout,
  onLocked,
  registerCloseGuard,
}: {
  businessId: string;
  allergens: readonly AllergenOption[];
  enabledLanguages: readonly AppLanguage[];
  currentCounts: MenuCounts | null;
  onClose: () => void;
  onImported?: (() => void) | undefined;
  onLayout: (wide: boolean) => void;
  onLocked: (locked: boolean) => void;
  registerCloseGuard: (guard: () => boolean) => void;
}) {
  const router = useRouter();
  const nextKey = useRef(createKeyGenerator()).current;
  const photoCounter = useRef(0);
  const runRef = useRef(0);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState<Step>("subir");
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [retry, setRetry] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const [review, setReview] = useState<ReviewState | null>(null);
  const [initialReview, setInitialReview] = useState<ReviewState | null>(null);
  const [initialExpanded, setInitialExpanded] = useState<string[]>([]);
  const [errors, setErrors] = useState<ReviewErrors | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingInput, setPendingInput] = useState<ImportActionInput | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Las miniaturas son URLs locales: se liberan al cerrar.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  });
  useEffect(() => {
    return () => {
      runRef.current += 1;
      for (const photo of photosRef.current) URL.revokeObjectURL(photo.url);
    };
  }, []);

  useEffect(() => {
    onLayout(step === "revisar");
  }, [step, onLayout]);
  useEffect(() => {
    onLocked(saving);
  }, [saving, onLocked]);

  // Foco en el título al llegar a la revisión.
  useEffect(() => {
    if (step === "revisar") titleRef.current?.focus();
  }, [step]);

  // Cerrar (X, Esc, clic fuera, Cancelar): en la lectura aborta la espera; en la revisión con
  // ediciones pregunta antes de descartar. Devuelve si se puede cerrar ya.
  const reviewRef = useRef({ step, review, initialReview });
  useEffect(() => {
    reviewRef.current = { step, review, initialReview };
  });
  useEffect(() => {
    registerCloseGuard(() => {
      const current = reviewRef.current;
      if (current.step === "leyendo") runRef.current += 1;
      if (current.step === "revisar" && current.review && current.initialReview && isEdited(current.initialReview, current.review)) {
        setDiscardOpen(true);
        return false;
      }
      return true;
    });
  }, [registerCloseGuard]);

  function addFiles(files: File[]) {
    setUploadError(null);
    setRetry(false);
    const accepted = files.filter(isAcceptedPhoto);
    const skipped = files.length - accepted.length;
    if (skipped > 0 && accepted.length === 0) {
      setUploadError(importErrorMessage("invalid_image_type"));
      return;
    }
    const items: PhotoItem[] = accepted.map((file) => ({
      id: `foto-${++photoCounter.current}`,
      file,
      url: URL.createObjectURL(file),
    }));
    const result = addPhotos(photos, items);
    for (const item of items) if (!result.photos.includes(item)) URL.revokeObjectURL(item.url);
    setPhotos(result.photos);
    setUploadNotice(result.overflow ? IMPORT_MAX_PHOTOS_NOTICE : null);
  }

  function removePhoto(id: string) {
    setPhotos((current) => {
      const removed = current.find((photo) => photo.id === id);
      if (removed) URL.revokeObjectURL(removed.url);
      return current.filter((photo) => photo.id !== id);
    });
    setUploadNotice(null);
    setUploadError(null);
  }

  async function readMenu() {
    if (photos.length === 0) return;
    const run = ++runRef.current;
    const cancelled = () => runRef.current !== run;
    setStep("leyendo");
    setUploadError(null);
    setUploadNotice(null);
    setRetry(false);
    setProgress({ done: 0, total: photos.length });

    try {
      const reduced = await reducePhotos(
        photos.map((photo) => photo.file),
        browserPhotoPreparer,
        { onProgress: (done, total) => !cancelled() && setProgress({ done, total }) },
      );
      if (cancelled()) return;
      if (!reduced.ok) {
        setUploadError(IMPORT_PHOTOS_TOO_BIG);
        setStep("subir");
        return;
      }

      setProgress(null);
      const form = new FormData();
      for (const file of reduced.files) form.append("images", file);
      const result = await proposeMenuImportAction(businessId, form);
      if (cancelled()) return;
      if (!result.ok) {
        setUploadError(result.error);
        setRetry(true);
        setStep("subir");
        return;
      }

      const proposed = reviewFromProposal(result.data, nextKey);
      setReview(proposed);
      setInitialReview(proposed);
      setInitialExpanded(
        (proposed.categories.length <= 3 ? proposed.categories : proposed.categories.slice(0, 1)).map((c) => c.key),
      );
      setErrors(null);
      setImportError(null);
      setStep("revisar");
    } catch (error) {
      if (cancelled()) return;
      setUploadError(error instanceof UnreadablePhotoError ? unreadablePhotoMessage(error.fileName) : importErrorMessage("ai_unavailable"));
      setRetry(!(error instanceof UnreadablePhotoError));
      setStep("subir");
    }
  }

  function cancelReading() {
    runRef.current += 1;
    setStep("subir");
    setProgress(null);
    toast(IMPORT_CANCELLED);
  }

  function restart() {
    setReview(null);
    setInitialReview(null);
    setErrors(null);
    setImportError(null);
    setStep("subir");
  }

  function change(update: (state: ReviewState) => ReviewState) {
    setReview((current) => (current ? update(current) : current));
    setErrors(null);
  }

  function removeCategoryWithUndo(key: string) {
    if (!review) return;
    const { state, removed } = removeCategory(review, key);
    if (!removed) return;
    setReview(state);
    setErrors(null);
    const name = removed.category.name.trim();
    toast(`Categoría «${name}» quitada de la importación.`, {
      duration: UNDO_DURATION,
      action: { label: "Deshacer", onClick: () => setReview((current) => (current ? restoreCategory(current, removed) : current)) },
    });
  }

  function removeDishWithUndo(key: string) {
    if (!review) return;
    const { state, removed } = removeDish(review, key);
    if (!removed) return;
    setReview(state);
    setErrors(null);
    const name = removed.dish.name.trim();
    toast(name === "" ? "Plato quitado de la importación." : `Plato «${name}» quitado de la importación.`, {
      duration: UNDO_DURATION,
      action: { label: "Deshacer", onClick: () => setReview((current) => (current ? restoreDish(current, removed) : current)) },
    });
  }

  function add(kind: "category" | "dish", categoryKey?: string) {
    if (!review) return;
    const key = nextKey();
    setReview(kind === "category" ? addCategory(review, key) : addDish(review, categoryKey ?? "", key));
    setErrors(null);
    requestAnimationFrame(() => document.getElementById(kind === "category" ? categoryNameId(key) : dishNameId(key))?.focus());
  }

  /** «Importar»: valida y abre la confirmación destructiva. NO llama a la API. */
  function onImport() {
    if (!review) return;
    const pressed = pressImport(review);
    if (pressed.kind === "invalid") {
      setErrors(pressed.errors);
      const id = firstErrorFieldId(review, pressed.errors);
      if (id) requestAnimationFrame(() => document.getElementById(id)?.focus());
      return;
    }
    if (pressed.kind === "empty") return;
    setErrors(null);
    setImportError(null);
    setPendingInput(pressed.input);
    setConfirmOpen(true);
  }

  /** Solo se ejecuta desde «Borrar mi carta e importar». */
  async function confirmReplace() {
    if (!pendingInput) return;
    setSaving(true);
    setImportError(null);
    try {
      const result = await importMenuAction(businessId, pendingInput, true);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      const summary = resultToast(result.data);
      toast.success(summary.title, { description: summary.description });
      router.refresh();
      onImported?.();
      onClose();
    } catch {
      setImportError(SAVE_FAILED);
    } finally {
      setSaving(false);
    }
  }

  function cancelReview() {
    if (review && initialReview && isEdited(initialReview, review)) setDiscardOpen(true);
    else onClose();
  }

  if (step === "leyendo") {
    const status = progress ? `Preparando las fotos… (${progress.done} de ${progress.total})` : "Leyendo la carta con IA…";
    return (
      <div className="flex flex-col gap-5">
        <DialogHeader className="pr-10 text-left">
          <DialogTitle>Leyendo tu carta…</DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
            Esto puede tardar hasta un minuto. No cierres esta ventana.
          </DialogDescription>
        </DialogHeader>
        <Progress
          value={progress ? Math.round((progress.done / progress.total) * 100) : null}
          aria-valuetext={status}
          aria-label="Progreso de la lectura"
        />
        <p role="status" aria-live="polite" className="text-[15px]">
          {status}
        </p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={cancelReading}>
            Cancelar
          </Button>
          <Button type="button" disabled aria-busy="true">
            <Spinner aria-hidden="true" role={undefined} aria-label={undefined} />
            Leyendo…
          </Button>
        </div>
      </div>
    );
  }

  if (step === "revisar" && review) {
    const counts = countReview(review);
    return (
      <>
        <ImportReviewStep
          review={review}
          initialExpanded={initialExpanded}
          errors={errors}
          importError={importError}
          allergens={allergens}
          enabledLanguages={enabledLanguages}
          saving={saving}
          titleRef={titleRef}
          onChange={change}
          onRemoveCategory={removeCategoryWithUndo}
          onRemoveDish={removeDishWithUndo}
          onAddCategory={() => add("category")}
          onAddDish={(categoryKey) => add("dish", categoryKey)}
          onRestart={restart}
          onCancel={cancelReview}
          onImport={onImport}
        />
        <p role="status" aria-live="polite" className="sr-only">
          Hemos encontrado {counts.categories} {counts.categories === 1 ? "categoría" : "categorías"} y {counts.dishes}{" "}
          {counts.dishes === 1 ? "plato" : "platos"}
        </p>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={REPLACE_TITLE}
          description={
            <>
              <p>{replaceWarning(currentCounts)}</p>
              <p className="mt-2 text-muted-foreground">{importingLine(counts)}</p>
              <p className="mt-1 text-muted-foreground">{REPLACE_KEEP_NOTE}</p>
            </>
          }
          confirmLabel={REPLACE_CONFIRM_LABEL}
          onConfirm={confirmReplace}
        />
        <ConfirmDialog
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          title={DISCARD_TITLE}
          description={DISCARD_TEXT}
          confirmLabel="Descartar"
          cancelLabel="Seguir revisando"
          onConfirm={onClose}
        />
      </>
    );
  }

  return (
    <ImportUploadStep
      photos={photos}
      error={uploadError}
      notice={uploadNotice}
      retry={retry}
      onAdd={addFiles}
      onRemove={removePhoto}
      onRead={readMenu}
    />
  );
}
