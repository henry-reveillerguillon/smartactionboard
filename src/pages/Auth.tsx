import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Lock, ArrowRight, Loader2, Sparkles, BarChart3, Users, Zap, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

const emailSchema = z.string().email("Veuillez saisir une adresse e-mail valide");
const passwordSchema = z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères");
const signupRoleSchema = z.enum(["manager", "equipe", "siege"]);

const FEATURES = [
  { icon: Zap, label: "Tâches priorisées chaque matin" },
  { icon: BarChart3, label: "Suivi de performance en temps réel" },
  { icon: Users, label: "Gestion d'équipe simplifiée" },
];

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signIn, signUp, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [signupRole, setSignupRole] = useState<"manager" | "equipe" | "siege">("equipe");
  

  // Redirect if already logged in
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!user || authLoading) return;
      const from = (location.state as any)?.from?.pathname as string | undefined;
      const { data, error } = await supabase
        .from("profiles")
        .select("onboarding_completed_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const onboarded = !error && Boolean(data?.onboarding_completed_at);
      if (!onboarded) {
        navigate("/onboarding", { replace: true, state: { from: { pathname: from || "/" } } });
        return;
      }
      navigate(from || "/", { replace: true });
    };
    run();
    return () => { cancelled = true; };
  }, [user, authLoading, navigate, location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      emailSchema.parse(email);
      passwordSchema.parse(password);
      if (tab === "signup") {
        if (!firstName.trim()) { setError("Le prénom est requis."); setLoading(false); return; }
        if (!lastName.trim()) { setError("Le nom est requis."); setLoading(false); return; }
      }
    } catch (validationError) {
      if (validationError instanceof z.ZodError) {
        setError(validationError.errors[0].message);
        setLoading(false);
        return;
      }
    }

    try {
      if (tab === "login") {
        const { error } = await signIn(email, password);
        if (error) {
          setError(
            error.message.includes("Invalid login credentials")
              ? "Adresse e-mail ou mot de passe incorrect."
              : error.message
          );
        }
      } else {
        const parsedRole = signupRoleSchema.safeParse(signupRole);
        if (!parsedRole.success) {
          setError("Veuillez choisir un rôle.");
          setLoading(false);
          return;
        }
        const { error } = await signUp(email, password, `${firstName.trim()} ${lastName.trim()}`);
        if (error) {
          if (error.message.includes("User already registered")) {
            setError("Un compte existe déjà avec cette adresse. Connectez-vous.");
          } else if (error.message.includes("over_email_send_rate_limit") || error.message.includes("security purposes")) {
            setError("Trop de tentatives. Veuillez patienter quelques secondes avant de réessayer.");
          } else {
            setError(error.message);
          }
        } else {
          // Auto-confirm is on — user is logged in, redirect handled by useEffect
        }
      }
    } catch {
      setError("Une erreur est survenue. Réessayez.");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col bg-background relative overflow-hidden">
      {/* Decorative gradient blobs */}
      <div className="pointer-events-none absolute -top-32 -left-32 w-80 h-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-primary/5 blur-3xl" />

      <div className="flex-1 flex flex-col items-center justify-center px-5 py-10 relative z-10">
        {/* Brand header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-8"
        >
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 mb-4">
            <Sparkles className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Smart Action Board
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Smart Action Board
          </p>
        </motion.div>

        {/* Main card */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="w-full max-w-sm"
        >
          <div className="rounded-3xl border border-border bg-card shadow-xl shadow-primary/5 p-6 space-y-5">
            {/* Tab switcher */}
            <div className="flex rounded-xl bg-secondary p-1 gap-1">
              {(["login", "signup"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setTab(t); setError(null); }}
                  className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
                    tab === t
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t === "login" ? "Se connecter" : "Créer un compte"}
                </button>
              ))}
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="space-y-3">
                  {tab === "signup" && (
                    <div className="flex gap-2">
                      <div className="relative group flex-1">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-muted-foreground transition-colors group-focus-within:text-primary" />
                        <Input
                          type="text"
                          placeholder="Prénom"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          required
                          className="pl-11 h-12 rounded-xl border-border bg-background/60 focus:bg-background transition-colors"
                          autoComplete="given-name"
                          maxLength={30}
                        />
                      </div>
                      <div className="relative group flex-1">
                        <Input
                          type="text"
                          placeholder="Nom"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          required
                          className="h-12 rounded-xl border-border bg-background/60 focus:bg-background transition-colors"
                          autoComplete="family-name"
                          maxLength={30}
                        />
                      </div>
                    </div>
                  )}

                  <div className="relative group">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-muted-foreground transition-colors group-focus-within:text-primary" />
                    <Input
                      type="email"
                      placeholder="Adresse e-mail"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="pl-11 h-12 rounded-xl border-border bg-background/60 focus:bg-background transition-colors"
                      autoComplete="email"
                    />
                  </div>

                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-muted-foreground transition-colors group-focus-within:text-primary" />
                    <Input
                      type="password"
                      placeholder="Mot de passe"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="pl-11 h-12 rounded-xl border-border bg-background/60 focus:bg-background transition-colors"
                      autoComplete={tab === "login" ? "current-password" : "new-password"}
                    />
                  </div>
                </div>

              <AnimatePresence mode="wait">
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-xl border border-destructive/20">
                      {error}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 text-base rounded-xl font-semibold shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all duration-200"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    {tab === "login" ? "Se connecter" : "Continuer"}
                    <ArrowRight className="w-4.5 h-4.5 ml-2" />
                  </>
                )}
              </Button>
            </form>

            {/* Switch tab hint */}
            <p className="text-center text-xs text-muted-foreground">
              {tab === "login" ? (
                <>
                  Pas encore de compte ?{" "}
                  <button
                    type="button"
                    onClick={() => { setTab("signup"); setError(null); }}
                    className="text-primary font-medium hover:underline"
                  >
                    Inscrivez-vous
                  </button>
                </>
              ) : (
                <>
                  Déjà un compte ?{" "}
                  <button
                    type="button"
                    onClick={() => { setTab("login"); setError(null); }}
                    className="text-primary font-medium hover:underline"
                  >
                    Connectez-vous
                  </button>
                </>
              )}
            </p>
          </div>
        </motion.div>

        {/* Feature pills */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.35 }}
          className="flex flex-wrap justify-center gap-2.5 mt-8 max-w-sm"
        >
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.45 + i * 0.1 }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-border text-xs text-muted-foreground shadow-sm"
            >
              <f.icon className="w-3.5 h-3.5 text-primary" />
              {f.label}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  );
};

export default Auth;
