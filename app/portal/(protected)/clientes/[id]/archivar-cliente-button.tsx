"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { borrarCliente, reactivarCliente } from "../actions";

export function ArchivarClienteButton({
  id,
  activo,
  tieneCompras,
}: {
  id: string;
  activo: boolean;
  tieneCompras: boolean;
}) {
  const [pending, startTransition] = useTransition();

  if (!activo) {
    return (
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => startTransition(() => reactivarCliente(id))}
      >
        {pending ? "Reactivando…" : "Reactivar cliente"}
      </Button>
    );
  }

  return (
    <Button
      variant="destructive"
      disabled={pending}
      onClick={() => {
        const pregunta = tieneCompras
          ? "Tiene compras, así que se archiva (no se pierde su historial). ¿Archivar?"
          : "¿Borrar este cliente?";
        if (confirm(pregunta)) startTransition(() => borrarCliente(id));
      }}
    >
      {pending ? "…" : tieneCompras ? "Archivar cliente" : "Borrar cliente"}
    </Button>
  );
}
