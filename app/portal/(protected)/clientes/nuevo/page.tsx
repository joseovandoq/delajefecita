import Link from "next/link";
import { ClienteForm } from "../cliente-form";
import { crearCliente } from "../actions";

export default function NuevoClientePage() {
  return (
    <div className="max-w-2xl">
      <Link href="/portal/clientes" className="text-sm text-muted-foreground hover:underline">
        ← Clientes
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Nuevo cliente</h1>
      <ClienteForm action={crearCliente} submitLabel="Agregar cliente" />
    </div>
  );
}
