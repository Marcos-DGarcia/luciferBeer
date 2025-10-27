// src/lib/qz.ts
// Stub de QZ Tray para Next.js
// Esto permite que print.ts compile y se pueda reemplazar con la lógica real más adelante

export async function ensureQZ(): Promise<boolean> {
  // Aquí normalmente verificarías si QZ Tray está instalado y listo
  console.log("Stub: ensureQZ llamado");
  return true; // simulamos que QZ Tray está listo
}

export async function printRaw(data: string): Promise<void> {
  // Aquí normalmente enviarías los datos a la impresora
  console.log("Stub: printRaw llamado con los siguientes datos:");
  console.log(data);
  // No hace nada más, solo evita errores de compilación
}
