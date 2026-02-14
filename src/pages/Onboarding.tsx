import { useCallback } from "react";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { User, Store, Shield, ChevronRight, ChevronLeft, Sparkles, Check } from "lucide-react";

const onboardingSchema = z
  .object({
    firstName: z.string().trim().min(1, "Le prénom est requis").max(30, "30 caractères max"),
    lastName: z.string().trim().min(1, "Le nom est requis").max(30, "30 caractères max"),
    storeId: z.string().trim().optional().default(""),
    role: z.enum(["manager", "equipe", "siege"]).default("equipe"),
    managerInviteCode: z.string().trim().max(80).optional(),
  })
  .superRefine((val, ctx) => {
    // Store is required for non-siege roles
    if (val.role !== "siege" && (!val.storeId || val.storeId.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Choisis un magasin",
        path: ["storeId"],
      });
    }
    if (val.role === "manager" || val.role === "siege") {
      const code = (val.managerInviteCode ?? "").trim();
      if (!code) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Code d'invitation requis",
          path: ["managerInviteCode"],
        });
      }
    }
  });

type OnboardingValues = z.infer<typeof onboardingSchema>;

const allSteps = [
  { id: "identity", label: "Identité", icon: User },
  { id: "role", label: "Rôle", icon: Shield },
  { id: "store", label: "Magasin", icon: Store },
] as const;

export default function Onboarding() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState(0);

  const from = (location.state as any)?.from?.pathname as string | undefined;
  const prefRoleRaw = (location.state as any)?.prefRole;
  const prefRole = prefRoleRaw === "manager" || prefRoleRaw === "equipe" || prefRoleRaw === "siege" ? prefRoleRaw : undefined;

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      storeId: "",
      role: prefRole ?? "equipe",
      managerInviteCode: "",
    },
    mode: "onSubmit",
  });

  const watchedRole = form.watch("role");

  // Siege users skip the store step
  const steps = useMemo(() => {
    if (watchedRole === "siege") return allSteps.filter((s) => s.id !== "store");
    return allSteps;
  }, [watchedRole]);

  const storesQuery = useQuery({
    queryKey: ["stores", "onboarding"],
    queryFn: async () => {
      const { data, error } = await supabase.from("stores").select("id,label").order("label", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (profile) {
      form.reset({
        firstName: (profile.first_name ?? "").trim(),
        lastName: (profile.last_name ?? "").trim(),
        storeId: (profile.store_id ?? "").trim(),
        role: prefRole ?? "equipe",
        managerInviteCode: "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, prefRole]);

  // Clamp step if steps array shrinks (e.g. switching to siege removes store step)
  useEffect(() => {
    if (step >= steps.length) setStep(steps.length - 1);
  }, [steps.length, step]);

  if (!loading && !user) {
    return <Navigate to="/auth" replace />;
  }

  const isSubmitting = form.formState.isSubmitting;
  const currentStepId = steps[step]?.id;

  const canAdvance = () => {
    const values = form.getValues();
    if (currentStepId === "identity") return values.firstName.trim().length > 0 && values.lastName.trim().length > 0;
    if (currentStepId === "store") return values.storeId.trim().length > 0;
    return true;
  };

  const nextStep = () => {
    if (step < steps.length - 1 && canAdvance()) setStep(step + 1);
  };

  const prevStep = () => {
    if (step > 0) setStep(step - 1);
  };

  // (step clamping moved above early return)

  const onSubmit = async (values: OnboardingValues) => {
    if (!user) return;

    const { data: existingProfile, error: selectError } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (selectError) {
      toast({ title: "Erreur", description: "Impossible de charger ton profil. Réessaie.", variant: "destructive" });
      return;
    }

    const storeId = values.role !== "siege" ? values.storeId.trim() : null;

    const write = existingProfile
      ? supabase.from("profiles").update({
          first_name: values.firstName.trim(),
          last_name: values.lastName.trim(),
          store_id: storeId,
        }).eq("user_id", user.id)
      : supabase.from("profiles").insert({
          user_id: user.id,
          first_name: values.firstName.trim(),
          last_name: values.lastName.trim(),
          store_id: storeId,
        });

    const { error: writeError } = await write;
    if (writeError) {
      toast({ title: "Erreur", description: "Impossible d'enregistrer ton onboarding. Réessaie.", variant: "destructive" });
      return;
    }

    const { error: roleErr } = await supabase.functions.invoke("set-role-with-invite", {
      body: {
        role: values.role,
        inviteCode: (values.role === "manager" || values.role === "siege") ? (values.managerInviteCode ?? "").trim() : undefined,
      },
    });
    if (roleErr) {
      let msg = "Impossible d'appliquer le rôle. Réessaie.";
      const anyErr = roleErr as any;
      if (anyErr?.context && typeof anyErr.context.json === "function") {
        try {
          const body = await anyErr.context.json();
          if (body?.error === "Invalid invite code") msg = "Code manager invalide";
        } catch { /* ignore */ }
      }
      toast({ title: "Erreur", description: msg, variant: "destructive" });
      return;
    }

    await supabase
      .from("profiles")
      .update({ onboarding_completed_at: new Date().toISOString() })
      .eq("user_id", user.id);

    await refreshProfile();

    // 🎉 Confetti celebration
    const burst = () => {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 }, zIndex: 1000 });
      setTimeout(() => confetti({ particleCount: 50, spread: 100, origin: { y: 0.65 }, zIndex: 1000 }), 200);
    };
    burst();

    toast({ title: "C'est bon 🎉", description: "Profil enregistré. Bienvenue !" });

    // Small delay so the user sees the confetti before navigating
    setTimeout(() => {
      if (values.role === "siege") {
        navigate("/siege", { replace: true });
      } else {
        navigate(from || "/", { replace: true });
      }
    }, 800);
  };

  const firstName = form.watch("firstName");

  const roles = [
    { value: "equipe" as const, label: "Équipe", desc: "Consulter et réaliser les tâches du magasin" },
    { value: "manager" as const, label: "Manager", desc: "Gérer l'équipe et piloter les performances" },
    { value: "siege" as const, label: "Siège", desc: "Vision globale sur tous les magasins" },
  ];

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      {/* Top accent bar */}
      <div className="h-1 bg-gradient-to-r from-primary via-info to-success" />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8">
        {/* Logo / Branding */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-8 text-center"
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
            <Sparkles className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">
            {currentStepId === "identity" && "Bienvenue sur NovaRetail"}
            {currentStepId === "role" && `Ravi de te connaître, ${firstName || "…"}`}
            {currentStepId === "store" && "Dernière étape"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1.5 max-w-xs mx-auto">
            {currentStepId === "identity" && "Dis-nous qui tu es pour personnaliser ton expérience."}
            {currentStepId === "role" && "Choisis ton rôle pour adapter l'interface."}
            {currentStepId === "store" && "Quel magasin souhaites-tu suivre ?"}
          </p>
        </motion.div>

        {/* Step indicators */}
        <div className="flex items-center gap-2 mb-8">
          {steps.map((s, i) => {
            const StepIcon = s.icon;
            const isActive = i === step;
            const isDone = i < step;
            return (
              <div key={s.id} className="flex items-center gap-2">
                {i > 0 && (
                  <div className={`w-8 h-px transition-colors duration-300 ${isDone ? "bg-primary" : "bg-border"}`} />
                )}
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300 ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                      : isDone
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isDone ? <Check className="w-4 h-4" /> : <StepIcon className="w-4 h-4" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Step content */}
        <div className="w-full max-w-sm">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)}>
              <AnimatePresence mode="wait">
                {currentStepId === "identity" && (
                  <motion.div
                    key="step-identity"
                    initial={{ opacity: 0, x: 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -30 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Prénom</FormLabel>
                          <FormControl>
                            <Input
                              autoComplete="given-name"
                              autoFocus
                              inputMode="text"
                              maxLength={30}
                              placeholder="Ex: Julie"
                              className="h-12 text-base"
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
                              className="h-12 text-base"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </motion.div>
                )}

                {currentStepId === "role" && (
                  <motion.div
                    key="step-role"
                    initial={{ opacity: 0, x: 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -30 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <FormField
                      control={form.control}
                      name="role"
                      render={({ field }) => (
                        <FormItem>
                          <div className="space-y-2">
                            {roles.map((r) => (
                              <button
                                key={r.value}
                                type="button"
                                onClick={() => field.onChange(r.value)}
                                className={`w-full text-left rounded-xl border-2 p-4 transition-all duration-200 ${
                                  field.value === r.value
                                    ? "border-primary bg-primary/5 shadow-sm"
                                    : "border-border bg-card hover:border-primary/30"
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <p className="font-semibold text-foreground">{r.label}</p>
                                    <p className="text-sm text-muted-foreground mt-0.5">{r.desc}</p>
                                  </div>
                                  <div
                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                                      field.value === r.value
                                        ? "border-primary bg-primary"
                                        : "border-muted-foreground/30"
                                    }`}
                                  >
                                    {field.value === r.value && (
                                      <Check className="w-3 h-3 text-primary-foreground" />
                                    )}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {(watchedRole === "manager" || watchedRole === "siege") && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                      >
                        <FormField
                          control={form.control}
                          name="managerInviteCode"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Code d'invitation</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Saisis ton code"
                                  autoComplete="one-time-code"
                                  inputMode="text"
                                  maxLength={80}
                                  className="h-12 text-base"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </motion.div>
                    )}
                  </motion.div>
                )}

                {currentStepId === "store" && (
                  <motion.div
                    key="step-store"
                    initial={{ opacity: 0, x: 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -30 }}
                    transition={{ duration: 0.2 }}
                  >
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
                              <SelectTrigger className="h-12 text-base">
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
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Navigation buttons */}
              <div className="mt-8 flex gap-3">
                {step > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={prevStep}
                    className="h-12"
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Retour
                  </Button>
                )}

                {step < steps.length - 1 ? (
                  <Button
                    type="button"
                    className="flex-1 h-12 text-base"
                    disabled={!canAdvance()}
                    onClick={nextStep}
                  >
                    Continuer
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    className="flex-1 h-12 text-base"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Enregistrement…" : "Commencer"}
                    {!isSubmitting && <Sparkles className="w-4 h-4 ml-2" />}
                  </Button>
                )}
              </div>
            </form>
          </Form>
        </div>

        {/* Step counter */}
        <p className="mt-6 text-xs text-muted-foreground">
          Étape {step + 1} sur {steps.length}
        </p>
      </main>
    </div>
  );
}
