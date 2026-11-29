"use client";

import { useEffect, useState } from "react";
import { MessageCircle, Share2, Receipt } from "lucide-react";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  linkWhatsApp,
  mensajeRecibo,
  normalizarTelefono,
  urlImagenRecibo,
  urlRecibo,
} from "@/lib/recibos";
import { guardarClienteDeVenta } from "@/app/portal/(protected)/clientes/actions";

/**
 * Panel que aparece después de registrar una venta: abre WhatsApp (el
 * del negocio, en este celular/compu) con el chat del cliente y el
 * mensaje + link al recibo ya escritos. El link muestra la imagen del
 * recibo como vista previa. "Compartir imagen" manda la foto como tal
 * (solo en celular, desde el menú de compartir).
 *
 * Al enviar, el WhatsApp se guarda en Clientes y la venta queda asignada
 * a ese cliente (así se llena el mini CRM sin capturar nada aparte).
 */
export function EnviarRecibo({
  ventaId,
  nombre,
  telefono,
  total,
  clienteGuardado = false,
}: {
  ventaId: string;
  nombre?: string | null;
  telefono?: string | null;
  total?: number | null;
  /** La venta ya tiene un cliente con nombre (se eligió en el formulario). */
  clienteGuardado?: boolean;
}) {
  const [origen, setOrigen] = useState("");
  const [tel, setTel] = useState(telefono ?? "");
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [guardadoComo, setGuardadoComo] = useState<{ tel: string; nombre: string } | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const [puedeCompartir, setPuedeCompartir] = useState(false);

  useEffect(() => {
    setOrigen(window.location.origin);
    setPuedeCompartir(typeof navigator !== "undefined" && "share" in navigator);
  }, []);

  useEffect(() => {
    setTel(telefono ?? "");
    setNombreNuevo("");
    setGuardadoComo(null);
  }, [telefono, ventaId]);

  const telNormalizado = normalizarTelefono(tel);
  const nombreCliente = nombre || nombreNuevo.trim() || null;
  const mensaje = mensajeRecibo({ nombre: nombreCliente, total, url: urlRecibo(origen, ventaId) });

  // Sin await: no debe frenar que se abra WhatsApp.
  function guardarCliente() {
    if (!telNormalizado || guardadoComo?.tel === telNormalizado) return;
    guardarClienteDeVenta({ ventaId, nombre: nombreCliente ?? undefined, telefono: tel })
      .then((r) => {
        if (r.cliente) setGuardadoComo({ tel: telNormalizado, nombre: r.cliente.nombre });
      })
      .catch(() => {
        // Si falla, el recibo igual se manda; se puede capturar en Clientes.
      });
  }

  async function compartirImagen() {
    guardarCliente();
    setCompartiendo(true);
    try {
      const res = await fetch(urlImagenRecibo(origen, ventaId));
      const blob = await res.blob();
      const archivo = new File([blob], "recibo-de-la-jefecita.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [archivo] })) {
        await navigator.share({ files: [archivo], text: mensaje });
      } else {
        window.open(urlImagenRecibo(origen, ventaId), "_blank");
      }
    } catch {
      // Cancelaron el menú de compartir: no pasa nada.
    } finally {
      setCompartiendo(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-green-600/30 bg-green-600/5 p-4">
      <p className="text-sm font-medium">Enviar recibo por WhatsApp</p>

      <div className="flex flex-col gap-1">
        <label htmlFor={`tel-${ventaId}`} className="text-xs text-muted-foreground">
          WhatsApp del cliente
        </label>
        <input
          id={`tel-${ventaId}`}
          type="tel"
          inputMode="tel"
          placeholder="10 dígitos, ej. 55 1234 5678"
          value={tel}
          onChange={(e) => setTel(e.target.value)}
          className="h-10 rounded-md border bg-background px-3 text-sm"
        />
        {tel && !telNormalizado && (
          <p className="text-xs text-destructive">
            No parece un teléfono válido. Puedes enviarlo igual y elegir el chat en WhatsApp.
          </p>
        )}
      </div>

      {!clienteGuardado && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`nombre-${ventaId}`} className="text-xs text-muted-foreground">
            Nombre (opcional)
          </label>
          <input
            id={`nombre-${ventaId}`}
            placeholder="Para saludarlo y guardarlo en Clientes"
            value={nombreNuevo}
            onChange={(e) => setNombreNuevo(e.target.value)}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <a
          href={linkWhatsApp(telNormalizado, mensaje)}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!origen}
          onClick={guardarCliente}
          className={cn(
            buttonVariants({ size: "lg" }),
            "bg-green-600 text-white hover:bg-green-700",
            !origen && "pointer-events-none opacity-50"
          )}
        >
          <MessageCircle /> Enviar por WhatsApp
        </a>
        {puedeCompartir && (
          <Button type="button" variant="outline" size="lg" onClick={compartirImagen} disabled={!origen || compartiendo}>
            <Share2 /> {compartiendo ? "Preparando…" : "Compartir imagen"}
          </Button>
        )}
        <a
          href={urlRecibo(origen, ventaId)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "ghost", size: "lg" })}
        >
          <Receipt /> Ver recibo
        </a>
      </div>

      {guardadoComo ? (
        <p className="text-xs text-green-700 dark:text-green-500">
          ✓ Guardado en Clientes como {guardadoComo.nombre}
        </p>
      ) : (
        telNormalizado && (
          <p className="text-xs text-muted-foreground">
            Al enviar, este WhatsApp se guarda en Clientes.
          </p>
        )
      )}
    </div>
  );
}

/** Botón chico para el historial: abre WhatsApp con el recibo de esa venta. */
export function BotonReciboWhatsApp({
  ventaId,
  nombre,
  contacto,
}: {
  ventaId: string;
  nombre?: string | null;
  contacto?: string | null;
}) {
  const [origen, setOrigen] = useState("");
  useEffect(() => setOrigen(window.location.origin), []);

  const mensaje = mensajeRecibo({ nombre, url: urlRecibo(origen, ventaId) });
  return (
    <a
      href={linkWhatsApp(normalizarTelefono(contacto), mensaje)}
      target="_blank"
      rel="noopener noreferrer"
      title="Enviar recibo por WhatsApp"
      aria-label="Enviar recibo por WhatsApp"
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon-sm" }),
        "text-green-600 hover:text-green-700",
        !origen && "pointer-events-none opacity-50"
      )}
    >
      <MessageCircle />
    </a>
  );
}
