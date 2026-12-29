"use client";

import { useEffect, useRef } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MOTIVOS_MERMA } from "@/lib/constants";
import { registrarMerma, type MermaResult } from "./actions";

const selectClass = "h-9 w-full rounded-md border bg-background px-3 text-sm";

export function MermaForm({
  origenes,
  hoy,
}: {
  origenes: { value: string; label: string }[];
  hoy: string;
}) {
  const [state, formAction] = useFormState<MermaResult, FormData>(registrarMerma, undefined);
  const form = useRef<HTMLFormElement>(null);

  // Al guardar se limpia, para no registrar dos veces lo mismo sin querer.
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={formAction} className="flex flex-col gap-4 rounded-lg border p-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="origen">¿De dónde salieron?</Label>
        <select id="origen" name="origen" defaultValue="" className={selectClass} required>
          <option value="" disabled>
            Elige lote y lugar
          </option>
          {origenes.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="cantidad">Cantidad</Label>
          <Input id="cantidad" name="cantidad" type="number" step="0.01" min="0.01" required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="motivo">¿Qué pasó?</Label>
          <select id="motivo" name="motivo" className={selectClass}>
            {MOTIVOS_MERMA.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="fecha">Fecha</Label>
          <Input id="fecha" name="fecha" type="date" defaultValue={hoy} required />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="notas">Notas</Label>
        <Input id="notas" name="notas" />
      </div>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-sm font-medium text-green-600">{state.ok}</p>}
      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="self-start">
      {pending ? "Guardando…" : "Registrar merma"}
    </Button>
  );
}
