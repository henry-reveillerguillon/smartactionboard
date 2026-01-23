import { AppHeader } from "@/components/AppHeader";

export default function Notifications() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader title="Notifications" subtitle="Alertes & mises à jour" />
      <main className="mx-auto w-full max-w-3xl px-4 py-6">
        <header className="mb-4">
          <h1 className="text-xl font-semibold">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Alertes et mises à jour liées à vos tâches du jour.
          </p>
        </header>

        <section className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          Aucune notification pour le moment.
        </section>
      </main>
    </div>
  );
}