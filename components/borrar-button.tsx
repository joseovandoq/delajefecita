"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";

/** Botón de borrar con confirmación; si la acción regresa un error, lo muestra. */
export function BorrarButton({
  action,
  mensaje,
}: {
  action: () => Promise<{ error?: string } | undefined>;
  mensaje: string;
}) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (!confirm(mensaje)) return;
    startTransition(async () => {
      const res = await action();
      if (res?.error) alert(res.error);
    });
  }

  return (
    <Button type="button" variant="destructive" size="sm" onClick={handleClick} disabled={isPending}>
      Borrar
    </Button>
  );
}
