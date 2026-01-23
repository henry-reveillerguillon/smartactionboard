import { AppHeader } from "@/components/AppHeader";

export default function Stats() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <AppHeader title="Statistiques" subtitle="Vue d’ensemble" />
      <main className="mx-auto w-full max-w-3xl px-4 py-6">
        <header className="mb-4">
          <h1 className="text-xl font-semibold">Statistiques</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vue d’ensemble de vos tâches du jour.
          </p>
        </header>

        <section className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          Cette page arrive bientôt.
        </section>
      </main>
    </div>
  );
}