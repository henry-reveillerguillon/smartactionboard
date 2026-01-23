import { AppHeader } from "@/components/AppHeader";

export default function Onboarding() {
  return (
    <div className="min-h-screen bg-background">
      <AppHeader title="Onboarding" />

      <main className="mx-auto w-full max-w-md px-4 pb-10">
        <section className="mt-4 rounded-2xl border border-border bg-card p-5">
          <h1 className="text-lg font-semibold text-foreground">
            Finalise ton compte
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Cette étape est requise avant d’accéder à l’application.
          </p>
        </section>
      </main>
    </div>
  );
}
