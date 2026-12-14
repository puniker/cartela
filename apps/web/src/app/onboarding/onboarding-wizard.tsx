"use client";

import { BUSINESS_NAME_MAX_LENGTH, LOCATION_MAX_LENGTH } from "@cartela/shared/business";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  LoaderCircleIcon,
  LockIcon,
  LogOutIcon,
  SparklesIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode, type Ref } from "react";

import { AuthTextField } from "@/app/(auth)/_components/auth-fields";
import { signOutAction } from "@/app/(auth)/actions";
import { LogoHorizontal } from "@/components/brand/logo";
import { formatFileSize, LogoInput } from "@/components/business/logo-input";
import { SlugField } from "@/components/business/slug-field";
import { useSlugAvailability, type SlugStatus } from "@/components/business/use-slug-availability";
import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { uploadImage } from "@/lib/api/upload";
import { setBusinessLogoAction } from "@/lib/business/actions";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";
import { validateBusinessBasics } from "@/lib/validation";

import { InitialsTile, initialsLogo } from "./_components/initials";
import { LivePreviewBadge, MenuMock, type MenuMockLogo } from "./_components/menu-mock";
import { OnboardingMobileProgress, OnboardingStepper, type OnboardingStep } from "./_components/onboarding-progress";
import { createBusinessAction } from "./actions";

type Phase = "form" | "saving" | "uploading";
type Logo = { file: File; url: string };

/** Tras crear el local (y subir el logo, si hay): la pantalla «Listo». */
const DONE_PATH = "/onboarding/listo";

/**
 * Alta del local en 3 pasos (nombre y dirección → logo → ubicación) con vista previa en vivo
 * en escritorio. Los pasos solo viven en el cliente: el local se crea al final, en una sola
 * llamada (`createBusinessAction`), y después se sube el logo, igual que con el formulario
 * de una página. Si la API rechaza el nombre o la dirección, se vuelve al paso 1.
 */
export function OnboardingWizard({ siteUrl, hasBusiness }: { siteUrl: string; hasBusiness: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<OnboardingStep>(1);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [editingSlug, setEditingSlug] = useState(false);
  const [location, setLocation] = useState("");
  const [logo, setLogo] = useState<Logo | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("form");
  const [, startTransition] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);

  const slugStatus = useSlugAvailability(slug);
  const busy = phase !== "form";
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const slugBlocked = slugStatus.state === "checking" || slugStatus.state === "taken" || slugStatus.state === "invalid";
  // Móvil: la dirección va resumida («Tu carta estará en… · Editar») salvo que haya que tocarla.
  const showSlugField =
    editingSlug || slugEdited || slugStatus.state === "taken" || slugStatus.state === "invalid" || Boolean(fieldErrors.slug);

  // Al cambiar de paso, el foco va al título del paso nuevo (lectores de pantalla y teclado).
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    headingRef.current?.focus();
  }, [step]);

  // La URL `blob:` del logo se libera al cambiarlo o al salir.
  useEffect(() => () => {
    if (logo) URL.revokeObjectURL(logo.url);
  }, [logo]);

  function onNameChange(value: string) {
    setName(value);
    if (!slugEdited) setSlug(slugify(value));
    // La dirección sale del nombre: sus errores dejan de valer al cambiarlo (salvo si la ha editado).
    if (fieldErrors.name || (!slugEdited && fieldErrors.slug)) {
      setFieldErrors((errors) => without(slugEdited ? errors : without(errors, "slug"), "name"));
    }
  }

  function goTo(next: OnboardingStep) {
    setError(null);
    setStep(next);
  }

  function validateStepOne(): boolean {
    const errors = validateBusinessBasics({ name });
    // Sin nombre, la dirección vacía no es un error aparte: se creará con el nombre.
    if (!slug && (name.trim() || slugEdited)) errors.slug = "Elige la dirección de tu carta.";
    else if (slugStatus.state === "invalid" || slugStatus.state === "taken") errors.slug = slugStatus.message;
    setFieldErrors(errors);
    if (errors.slug) setEditingSlug(true);
    return Object.keys(errors).length === 0;
  }

  function create(withLocation: boolean) {
    setError(null);
    const place = withLocation ? location : "";
    const errors = validateBusinessBasics({ name, location: place });
    if (errors.location) {
      setFieldErrors(errors);
      return;
    }
    if (!validateStepOne()) {
      goTo(1);
      return;
    }

    startTransition(async () => {
      setPhase("saving");
      const result = await createBusinessAction({ name, slug, location: place });
      if (!result.ok) {
        const errors = result.fieldErrors ?? {};
        setFieldErrors(errors);
        setError(result.error);
        setPhase("form");
        if (errors.name || errors.slug) {
          if (errors.slug) setEditingSlug(true);
          setStep(1);
        }
        return;
      }

      if (logo) {
        setPhase("uploading");
        const upload = await uploadImage({ businessId: result.data.businessId, kind: "logo" }, logo.file);
        const saved = upload.ok ? await setBusinessLogoAction(result.data.businessId, upload.path) : upload;
        if (!saved.ok) {
          // El local ya existe: no bloqueamos; podrá subir el logo desde Ajustes.
          setLogoError(saved.error);
          return;
        }
      }
      router.push(DONE_PATH);
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (step === 1) {
      if (slugStatus.state === "checking") return;
      if (validateStepOne()) goTo(2);
    } else if (step === 2) {
      goTo(3);
    } else {
      create(true);
    }
  }

  const previewLogo: MenuMockLogo =
    phase === "uploading" ? { kind: "uploading" } : logo ? { kind: "image", src: logo.url } : name.trim() ? initialsLogo(name) : { kind: "empty" };

  if (logoError) {
    return (
      // El local ya está creado: la salida de la cabecera es «Volver al panel».
      <Frame step={3} hasBusiness busy={false}>
        <main id="contenido" className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-7 md:mx-auto md:w-full md:max-w-xl lg:pt-16">
          <h1 className="font-display text-[30px] leading-[1.1] font-bold text-foreground lg:text-[40px] lg:tracking-[-1px]">
            ¡{name.trim()} ya tiene carta!
          </h1>
          <StatusAlert tone="warning" title="El logo no se ha podido subir">
            {logoError} Puedes subirlo más tarde desde Ajustes del local.
          </StatusAlert>
          <Button onClick={() => router.push(DONE_PATH)} className="mt-auto w-full lg:mt-0 lg:w-fit">
            Continuar
            <ArrowRightIcon aria-hidden="true" />
          </Button>
        </main>
      </Frame>
    );
  }

  const back =
    step > 1 ? (
      <Button
        type="button"
        variant="neutral"
        size="icon"
        onClick={() => goTo((step - 1) as OnboardingStep)}
        disabled={busy}
        aria-label="Volver al paso anterior"
      >
        <ArrowLeftIcon aria-hidden="true" />
      </Button>
    ) : hasBusiness ? (
      <Button asChild variant="neutral" size="icon">
        <Link href="/panel" aria-label="Volver al panel">
          <ArrowLeftIcon aria-hidden="true" />
        </Link>
      </Button>
    ) : null;

  return (
    <Frame step={step} hasBusiness={hasBusiness} busy={busy} mobileLeading={back}>
      <div className="flex flex-1">
        <main
          id="contenido"
          className="flex flex-1 flex-col px-5 pt-5 pb-7 md:mx-auto md:w-full md:max-w-xl lg:mx-0 lg:w-[55%] lg:max-w-none lg:flex-none lg:px-12 lg:pt-16 lg:pb-12 xl:w-[640px] xl:pr-[72px] xl:pl-24"
        >
          <form onSubmit={onSubmit} noValidate aria-busy={busy} className="flex flex-1 flex-col gap-[18px] lg:gap-6">
            {step === 1 ? (
              <>
                <StepTitle ref={headingRef} title="¿Cómo se llama tu local?">
                  Es lo primero que verán tus clientes al abrir la carta.
                  <span className="hidden lg:inline"> Mira a la derecha cómo va quedando.</span>
                </StepTitle>
                {error ? <StatusAlert tone="error">{error}</StatusAlert> : null}
                <AuthTextField
                  name="name"
                  label="Nombre del local"
                  placeholder="Por ejemplo, Bar Txoko"
                  required
                  maxLength={BUSINESS_NAME_MAX_LENGTH}
                  autoComplete="organization"
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  error={fieldErrors.name}
                />
                {showSlugField ? null : (
                  <SlugSummary
                    host={host}
                    slug={slug}
                    status={slugStatus}
                    onEdit={() => {
                      setEditingSlug(true);
                      // El campo aparece en el siguiente render.
                      requestAnimationFrame(() => document.getElementById("campo-slug")?.focus());
                    }}
                  />
                )}
                <div className={cn(!showSlugField && "hidden lg:block")}>
                  <SlugField
                    value={slug}
                    onChange={(value) => {
                      setSlugEdited(true);
                      setSlug(value);
                      if (fieldErrors.slug) setFieldErrors((errors) => without(errors, "slug"));
                    }}
                    status={slugStatus}
                    siteUrl={siteUrl}
                    error={fieldErrors.slug}
                    placeholder="se crea con el nombre"
                    hint={
                      !slug
                        ? "La crearemos a partir del nombre de tu local."
                        : slugStatus.state === "available" || slugStatus.state === "checking"
                          ? "Se crea sola con el nombre; puedes cambiarla."
                          : "Solo minúsculas sin tildes, números y guiones."
                    }
                  />
                </div>
                <StepActions
                  primary={
                    <Button type="submit" disabled={slugBlocked} className="lg:px-6">
                      <ArrowRightIcon aria-hidden="true" />
                      Continuar
                    </Button>
                  }
                />
              </>
            ) : step === 2 ? (
              <>
                <StepTitle ref={headingRef} title="Sube tu logo">
                  Sale arriba en tu carta. Si no tienes, no pasa nada: usaremos tus iniciales.
                </StepTitle>
                <LogoInput
                  file={logo?.file ?? null}
                  previewUrl={logo?.url ?? null}
                  onFileChange={(file) => setLogo(file ? { file, url: URL.createObjectURL(file) } : null)}
                  fallback={<InitialsTile name={name} />}
                  status={
                    logo ? (
                      <span className="inline-flex items-center gap-1.5">
                        <CircleCheckIcon aria-hidden="true" className="size-3.5 text-success" />
                        {formatFileSize(logo.file.size)} · Listo para subir
                      </span>
                    ) : null
                  }
                />
                <StepActions
                  onBack={() => goTo(1)}
                  onSkip={() => {
                    setLogo(null);
                    goTo(3);
                  }}
                  primary={
                    <Button type="submit" className="lg:px-6">
                      <ArrowRightIcon aria-hidden="true" />
                      Continuar
                    </Button>
                  }
                />
              </>
            ) : (
              <>
                <StepTitle ref={headingRef} title="¿Dónde estáis?">
                  Sale en tu carta, debajo del nombre. Así quien la abre sabe que está en el sitio correcto.
                </StepTitle>
                {error ? <StatusAlert tone="error">{error}</StatusAlert> : null}
                <AuthTextField
                  name="location"
                  label="Dirección o zona"
                  maxLength={LOCATION_MAX_LENGTH}
                  autoComplete="street-address"
                  hint="Opcional. Puedes poner solo el barrio: «Parte Vieja, Donostia»."
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  error={fieldErrors.location}
                  disabled={busy}
                />
                <StepActions
                  busy={busy}
                  onBack={() => goTo(2)}
                  onSkip={() => create(false)}
                  primary={
                    <Button type="submit" disabled={busy} aria-busy={busy || undefined} className="lg:px-6">
                      {busy ? (
                        <Spinner aria-hidden="true" role={undefined} aria-label={undefined} className="size-5" />
                      ) : (
                        <SparklesIcon aria-hidden="true" />
                      )}
                      {phase === "saving" ? "Creando tu carta…" : phase === "uploading" ? "Subiendo el logo…" : "Crear mi carta"}
                    </Button>
                  }
                />
                <p aria-live="polite" className="sr-only">
                  {phase === "saving" ? "Creando tu carta…" : phase === "uploading" ? "Subiendo el logo…" : ""}
                </p>
              </>
            )}
          </form>
        </main>

        <PreviewPanel host={host} slug={slug} slugStatus={slugStatus} name={name} location={location} logo={previewLogo} />
      </div>
    </Frame>
  );
}

function without(errors: Record<string, string>, key: string): Record<string, string> {
  const rest = { ...errors };
  delete rest[key];
  return rest;
}

/** Barra superior (escritorio: logo, pasos y salida; móvil: progreso) y fondo de la página. */
function Frame({
  step,
  hasBusiness,
  busy,
  mobileLeading,
  children,
}: {
  step: OnboardingStep;
  hasBusiness: boolean;
  busy: boolean;
  mobileLeading?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-background">
      <header className="hidden h-[72px] shrink-0 items-center justify-between gap-6 border-b bg-card px-10 lg:flex">
        <LogoHorizontal className="flex-1" />
        <OnboardingStepper step={step} />
        <div className="flex flex-1 justify-end">
          {hasBusiness ? (
            <Button asChild variant="ghost">
              <Link href="/panel">
                <ArrowLeftIcon aria-hidden="true" />
                Volver al panel
              </Link>
            </Button>
          ) : (
            <form action={signOutAction}>
              <Button type="submit" variant="ghost" disabled={busy}>
                <LogOutIcon aria-hidden="true" />
                Salir
              </Button>
            </form>
          )}
        </div>
      </header>
      <div className="px-5 md:mx-auto md:w-full md:max-w-xl lg:hidden">
        <OnboardingMobileProgress step={step} leading={mobileLeading} />
      </div>
      {children}
    </div>
  );
}

function StepTitle({
  ref,
  title,
  children,
}: {
  ref: Ref<HTMLHeadingElement>;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 lg:gap-2.5">
      <h1
        ref={ref}
        tabIndex={-1}
        className="font-display text-[30px] leading-[1.1] font-bold text-foreground outline-none lg:text-[40px] lg:leading-[43px] lg:tracking-[-1px]"
      >
        {title}
      </h1>
      <p className="text-base leading-[23px] text-muted-foreground lg:text-[17px] lg:leading-[26px]">{children}</p>
    </div>
  );
}

/**
 * Acciones de un paso. Móvil: principal a lo ancho al pie y «Ahora no» debajo (volver va
 * arriba, en la barra de progreso). Escritorio: «Atrás» a la izquierda, «Ahora no» y principal
 * a la derecha.
 */
function StepActions({
  primary,
  onBack,
  onSkip,
  busy = false,
}: {
  primary: ReactNode;
  onBack?: () => void;
  onSkip?: () => void;
  busy?: boolean;
}) {
  return (
    <div className="mt-auto flex flex-col gap-2 pt-2 *:data-[slot=button]:w-full lg:mt-2 lg:flex-row lg:items-center lg:justify-end lg:gap-3 lg:*:data-[slot=button]:w-auto">
      {onBack ? (
        <Button type="button" variant="ghost" onClick={onBack} disabled={busy} className="hidden lg:mr-auto lg:inline-flex">
          <ArrowLeftIcon aria-hidden="true" />
          Atrás
        </Button>
      ) : null}
      {onSkip ? (
        <Button type="button" variant="ghost" onClick={onSkip} disabled={busy} className="order-last lg:order-none">
          Ahora no
        </Button>
      ) : null}
      {primary}
    </div>
  );
}

/** «Tu carta estará en cartela.es/c/bar-txoko · Disponible · Editar» (móvil). */
function SlugSummary({
  host,
  slug,
  status,
  onEdit,
}: {
  host: string;
  slug: string;
  status: SlugStatus;
  onEdit: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md border bg-card p-4 lg:hidden">
      <p className="text-[13px] text-muted-foreground">Tu carta estará en</p>
      <p className="text-[17px] break-all">
        <span className="text-muted-foreground">{host}/c/</span>
        <span className="font-extrabold text-primary">{slug || "…"}</span>
      </p>
      <div className="flex flex-wrap items-center gap-x-1.5 text-[13px] font-bold">
        <span aria-live="polite" className="inline-flex items-center gap-1.5">
          {status.state === "available" ? (
            <>
              <CircleCheckIcon aria-hidden="true" className="size-3.5 text-success" />
              <span className="text-success">Disponible</span>
            </>
          ) : status.state === "checking" ? (
            <>
              <LoaderCircleIcon aria-hidden="true" className="size-3.5 animate-spin text-muted-foreground" />
              <span className="text-muted-foreground">Comprobando…</span>
            </>
          ) : status.state === "error" ? (
            <span className="text-destructive">{status.message}</span>
          ) : (
            <span className="font-normal text-muted-foreground">Se crea con el nombre</span>
          )}
        </span>
        <span aria-hidden="true" className="text-muted-foreground">
          ·
        </span>
        <button
          type="button"
          onClick={onEdit}
          className="-my-3 inline-flex min-h-11 cursor-pointer items-center rounded-sm px-1 text-primary hover:underline"
        >
          Editar<span className="sr-only"> la dirección de tu carta</span>
        </button>
      </div>
    </div>
  );
}

/** Columna derecha de escritorio: «Vista previa en vivo», la URL y la maqueta del móvil. */
function PreviewPanel({
  host,
  slug,
  slugStatus,
  name,
  location,
  logo,
}: {
  host: string;
  slug: string;
  slugStatus: SlugStatus;
  name: string;
  location: string;
  logo: MenuMockLogo;
}) {
  const taken = slugStatus.state === "taken" || slugStatus.state === "invalid";
  return (
    <section aria-label="Vista previa en vivo" className="hidden min-w-0 flex-1 p-6 lg:flex">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-[32px] bg-primary-soft p-6">
        <LivePreviewBadge />
        <p
          className={cn(
            "flex max-w-full items-center gap-2 rounded-[12px] bg-card px-4 py-2.5 text-[15px]",
            taken && "outline-2 outline-destructive",
          )}
        >
          {taken ? (
            <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-destructive" />
          ) : (
            <LockIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate">
            <span className="text-muted-foreground">{host}/c/ </span>
            <span className={cn("font-bold", taken ? "text-destructive" : "text-foreground")}>{slug || "…"}</span>
          </span>
        </p>
        <MenuMock name={name} location={location} logo={logo} />
      </div>
    </section>
  );
}
