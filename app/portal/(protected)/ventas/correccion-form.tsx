"use client";

import { useFormState, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type ActionResult = { error?: string } | undefined;
type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

const selectClass = "h-9 rounded-md border bg-background px-3 text-sm";

/** Corrige una venta (si trae `venta`) o una entrega a consignación. */
export function CorreccionForm({
  action,
  cantidad,
  fecha,
  notas,
  venta,
}: {
  action: Action;
  cantidad: number;
  fecha: string;
  notas: string | null;
  venta?: {
    precioUnitario: number;
    metodoPago: string | null;
    clienteId: string | null;
    clientes: { id: string; nombre: string }[];
  };
}) {
  const [state, formAction] = useFormState<ActionResult, FormData>(action, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4 rounded-lg border p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="cantidad">Cantidad</Label>
          <Input id="cantidad" name="cantidad" type="number" step="0.01" min="0.01" defaultValue={cantidad} required />
        </div>
        {venta && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="precioUnitario">Precio unitario</Label>
            <Input id="precioUnitario" name="precioUnitario" type="number" step="0.01" min="0.01" defaultValue={venta.precioUnitario} required />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="fecha">Fecha</Label>
          <Input id="fecha" name="fecha" type="date" defaultValue={fecha} required />
        </div>
      </div>

      {venta && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="metodoPago">Forma de pago</Label>
            <select id="metodoPago" name="metodoPago" defaultValue={venta.metodoPago ?? ""} className={selectClass}>
              <option value="">Sin registrar</option>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="terminal">Terminal</option>
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="clienteId">Cliente</Label>
            <select id="clienteId" name="clienteId" defaultValue={venta.clienteId ?? ""} className={selectClass}>
              <option value="">Sin asignar</option>
              {venta.clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="notas">Notas</Label>
        <Textarea id="notas" name="notas" defaultValue={notas ?? ""} />
      </div>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="self-start">
      {pending ? "Guardando…" : "Guardar cambios"}
    </Button>
  );
}
