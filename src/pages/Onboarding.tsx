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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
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
  role: z.enum(["manager", "equipe"]).default("equipe"),
  managerInviteCode: z.string().trim().max(80).optional(),
  briefRole: z.enum(["manager", "equipe"]).default("equipe"),
}).superRefine((val, ctx) => {
  if (val.role === "manager") {
    const code = (val.managerInviteCode ?? "").trim();
    if (!code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Code manager requis",
        path: ["managerInviteCode"],
      });
    }
  }
});

type OnboardingValues = z.infer<typeof onboardingSchema>;

export default function Onboarding() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showAdvanced, setShowAdvanced] = useState(false);

  const from = (location.state as any)?.from?.pathname as string | undefined;
  const prefRoleRaw = (location.state as any)?.prefRole;
  const prefRole = prefRoleRaw === 'manager' || prefRoleRaw === 'equipe' ? prefRoleRaw : undefined;

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      storeId: "",
      role: prefRole ?? "equipe",
      managerInviteCode: "",
      briefRole: "equipe",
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
        role: prefRole ?? "equipe",
        managerInviteCode: "",
        briefRole: "equipe",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, prefRole]);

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

    // 2) Apply role selection.
    // NOTE: direct role writes are blocked by RLS. We must go through a backend function.
    const { error: roleErr } = await supabase.functions.invoke("set-role-with-invite", {
      body: {
        role: values.role,
        inviteCode: values.role === "manager" ? (values.managerInviteCode ?? "").trim() : undefined,
      },
    });
    if (roleErr) {
      let msg = "Impossible d’appliquer le rôle. Réessaie.";
      // Try to extract the JSON error returned by the function.
      const anyErr = roleErr as any;
      if (anyErr?.context && typeof anyErr.context.json === 'function') {
        try {
          const body = await anyErr.context.json();
          if (body?.error === 'Invalid invite code') msg = 'Code manager invalide';
        } catch {
          // ignore
        }
      }
      toast({ title: "Erreur", description: msg, variant: "destructive" });
      return;
    }

    // 3) Brief tone preference (non-privileged) stored in user_preferences.
    await supabase.from("user_preferences").upsert(
      {
        user_id: user.id,
        brief_role: values.briefRole,
      },
      { onConflict: "user_id" },
    );

    // 4) Mark onboarding complete last (prevents being considered onboarded if role failed).
    await supabase
      .from("profiles")
      .update({ onboarding_completed_at: new Date().toISOString() })
      .eq("user_id", user.id);

    // Ensure auth context sees the updated onboarding_completed_at (prevents redirect loops).
    await refreshProfile();

    toast({
      title: "C’est bon",
      description: "Profil enregistré.",
    });

    navigate(from || "/", { replace: true });
  };

  return (
    <div className="app-container">
      <AppHeader
        title="Onboarding"
        subtitle="Quelques infos pour personnaliser ton expérience"
      />

      <main className="px-5 py-6">
        <Card className="mx-auto w-full max-w-md rounded-2xl border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">
            Finalise ton compte
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Renseigne ton nom et ton magasin de référence.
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
                  name="role"
                  render={({ field }) => (
                    <FormItem className="rounded-xl border border-border bg-background/40 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <FormLabel>Ton rôle</FormLabel>
                          <p className="mt-1 text-sm text-muted-foreground">
                            “Manager” nécessite un code d’invitation.
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant={field.value === "manager" ? "default" : "secondary"}
                          onClick={() => field.onChange("manager")}
                        >
                          Manager
                        </Button>
                        <Button
                          type="button"
                          variant={field.value === "equipe" ? "default" : "secondary"}
                          onClick={() => field.onChange("equipe")}
                        >
                          Équipe
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {form.watch("role") === "manager" ? (
                  <FormField
                    control={form.control}
                    name="managerInviteCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Code manager</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Code d’invitation"
                            autoComplete="one-time-code"
                            inputMode="text"
                            maxLength={80}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

                <div className="pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto px-0 py-1 text-muted-foreground"
                    onClick={() => setShowAdvanced((v) => !v)}
                  >
                    {showAdvanced ? "Masquer les options avancées" : "Options avancées"}
                  </Button>
                </div>

                {showAdvanced ? (
                  <FormField
                    control={form.control}
                    name="briefRole"
                    render={({ field }) => (
                      <FormItem className="rounded-xl border border-border bg-background/40 p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <FormLabel>Ton du brief</FormLabel>
                            <p className="mt-1 text-sm text-muted-foreground">
                              Change uniquement le style du brief (pas les droits).
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant={field.value === "manager" ? "default" : "secondary"}
                            onClick={() => field.onChange("manager")}
                          >
                            Manager
                          </Button>
                          <Button
                            type="button"
                            variant={field.value === "equipe" ? "default" : "secondary"}
                            onClick={() => field.onChange("equipe")}
                          >
                            Équipe
                          </Button>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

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
