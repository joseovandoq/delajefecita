"use client";

import { useFormState, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatoTelefono } from "@/lib/recibos";

type ActionResult = { error?: string } | undefined;

export function ClienteForm({
  action,
  submitLabel,
  defaultValues,
}: {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  defaultValues?: {
    nombre: string;
    telefono: string | null;
    contacto: string | null;
    notas: string | null;
  };
}) {
  const [state, formAction] = useFormState<ActionResult, FormData>(action, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4 rounded-lg border p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="nombre-cliente">Nombre</Label>
          <Input
            id="nombre-cliente"
            name="nombre"
            placeholder="Ej. Fernanda Ruiz"
            defaultValue={defaultValues?.nombre}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="telefono-cliente">WhatsApp</Label>
          <Input
            id="telefono-cliente"
            name="telefono"
            type="tel"
            inputMode="tel"
            placeholder="10 dígitos, ej. 55 1234 5678"
            defaultValue={defaultValues?.telefono ? formatoTelefono(defaultValues.telefono) : ""}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="contacto-cliente">Otro contacto (opcional)</Label>
        <Input
          id="contacto-cliente"
          name="contacto"
          placeholder="Instagram, correo, etc."
          defaultValue={defaultValues?.contacto ?? ""}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="notas-cliente">Notas</Label>
        <Textarea
          id="notas-cliente"
          name="notas"
          placeholder="Qué salsas le gustan, dónde lo conocimos, si quiere que le avisemos de nuevas…"
          defaultValue={defaultValues?.notas ?? ""}
        />
      </div>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <SubmitButton label={submitLabel} />
    </form>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="self-start">
      {pending ? "Guardando…" : label}
    </Button>
  );
}
