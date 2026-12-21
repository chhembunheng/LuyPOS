export default function TableQrNotFound() {
  return <main className="grid min-h-dvh place-items-center p-5">
    <section className="w-full max-w-md rounded-xl bg-card p-6">
      <h1 className="text-2xl font-semibold">Table QR code unavailable</h1>
      <p className="mt-3 text-sm text-muted-foreground">Scan the QR code currently displayed at your table or ask your server for help.</p>
    </section>
  </main>;
}
