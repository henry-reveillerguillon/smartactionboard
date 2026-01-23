import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";

const onboardingSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "Le prénom est requis")
    .max(30, "30 caractères max"),
  lastName: z
    .string()
    .trim()
    .min(1, "Le nom est requis")
    .max(30, "30 caractères max"),
  storeId: z.string().trim().min(1, "Choisis un magasin"),
  requestManagerRole: z.boolean().default(false),
});

type OnboardingValues = z.infer<typeof onboardingSchema>;

export default function Onboarding() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname as string | undefined;

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      storeId: "",
      requestManagerRole: false,
    },
    mode: "onSubmit",
  });

  const storesQuery = useQuery({
    queryKey: ["stores", "onboarding"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stores")
        .select("id,label")
        .order("label", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    // Pre-fill when profile is loaded.
    if (profile) {
      form.reset({
        firstName: (profile.first_name ?? "").trim(),
        lastName: (profile.last_name ?? "").trim(),
        storeId: (profile.store_id ?? "").trim(),
        requestManagerRole: false,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  // Must be authenticated to onboard (route is already behind RequireAuth, but keep this safe).
  if (!loading && !user) {
    return <Navigate to="/auth" replace />;
  }

  const isSubmitting = form.formState.isSubmitting;

  const onSubmit = async (values: OnboardingValues) => {
    if (!user) return;

    // 1) Upsert-ish profile write (select then insert/update) to avoid relying on unique constraints.
    const { data: existingProfile, error: selectError } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (selectError) {
      toast({
        title: "Erreur",
        description: "Impossible de charger ton profil. Réessaie.",
        variant: "destructive",
      });
      return;
    }

    const payload = {
      user_id: user.id,
      first_name: values.firstName.trim(),
      last_name: values.lastName.trim(),
      store_id: values.storeId.trim(),
      onboarding_completed_at: new Date().toISOString(),
    };

    const write = existingProfile
      ? supabase.from("profiles").update(payload).eq("user_id", user.id)
      : supabase.from("profiles").insert(payload);

    const { error: writeError } = await write;
    if (writeError) {
      toast({
        title: "Erreur",
        description: "Impossible d’enregistrer ton onboarding. Réessaie.",
        variant: "destructive",
      });
      return;
    }

    // Ensure auth context sees the updated onboarding_completed_at (prevents redirect loops).
    await refreshProfile();

    // 2) Optional role request (manager) — do not self-promote.
    if (values.requestManagerRole) {
      const { data: pending } = await supabase
        .from("role_requests")
        .select("id,status")
        .eq("user_id", user.id)
        .eq("status", "pending")
        .maybeSingle();

      if (!pending) {
        const { error: reqError } = await supabase.from("role_requests").insert({
          user_id: user.id,
          requested_role: "manager",
          status: "pending",
        });

        if (reqError) {
          // Onboarding is still completed; we only warn about role request.
          toast({
            title: "Onboarding OK",
            description:
              "Ton onboarding est enregistré, mais la demande de rôle n’a pas pu être envoyée.",
            variant: "destructive",
          });
          navigate(from || "/", { replace: true });
          return;
        }
      }
    }

    toast({
      title: "C’est bon",
      description: values.requestManagerRole
        ? "Profil enregistré. Ta demande de rôle a été envoyée."
        : "Profil enregistré.",
    });

    navigate(from || "/", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        title="Onboarding"
        subtitle="Quelques infos pour personnaliser ton expérience"
      />

      <main className="mx-auto w-full max-w-md px-4 pb-10">
        <Card className="mt-4 rounded-2xl border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">
            Finalise ton compte
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Renseigne ton nom, ton magasin de référence, et (optionnel) demande le rôle
            manager.
          </p>

          <div className="mt-5">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prénom</FormLabel>
                        <FormControl>
                          <Input
                            autoComplete="given-name"
                            inputMode="text"
                            maxLength={30}
                            placeholder="Ex: Julie"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nom</FormLabel>
                        <FormControl>
                          <Input
                            autoComplete="family-name"
                            inputMode="text"
                            maxLength={30}
                            placeholder="Ex: Martin"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="storeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Magasin de référence</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(v) => field.onChange(v)}
                        disabled={storesQuery.isLoading || storesQuery.isError}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                storesQuery.isLoading
                                  ? "Chargement…"
                                  : storesQuery.isError
                                    ? "Erreur de chargement"
                                    : "Choisir un magasin"
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(storesQuery.data ?? []).map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="requestManagerRole"
                  render={({ field }) => (
                    <FormItem className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background/40 p-4">
                      <div className="min-w-0">
                        <FormLabel>Demander le rôle manager</FormLabel>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Ta demande sera soumise à validation (pas de droits supplémentaires
                          immédiats).
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          aria-label="Demander le rôle manager"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? "Enregistrement…" : "Terminer"}
                </Button>
              </form>
            </Form>
          </div>
        </Card>
      </main>
    </div>
  );
}
