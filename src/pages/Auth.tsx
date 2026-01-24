import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AppHeader } from '@/components/AppHeader';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { z } from 'zod';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';

const emailSchema = z.string().email('Veuillez saisir une adresse e-mail valide');
const passwordSchema = z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères');

const signupRoleSchema = z.enum(['manager', 'equipe']);

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signIn, signUp, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [signupRole, setSignupRole] = useState<'manager' | 'equipe'>('equipe');

  // Redirect if already logged in
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!user || authLoading) return;

      const from = (location.state as any)?.from?.pathname as string | undefined;

      const { data, error } = await supabase
        .from('profiles')
        .select('onboarding_completed_at')
        .eq('user_id', user.id)
        .maybeSingle();

      if (cancelled) return;

      // If profile cannot be loaded, fall back to the safest path: onboarding.
      const onboarded = !error && Boolean(data?.onboarding_completed_at);

      if (!onboarded) {
        navigate('/onboarding', { replace: true, state: { from: { pathname: from || '/' } } });
        return;
      }

      navigate(from || '/', { replace: true });
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, navigate, location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    // Validate inputs
    try {
      emailSchema.parse(email);
      passwordSchema.parse(password);
    } catch (validationError) {
      if (validationError instanceof z.ZodError) {
        setError(validationError.errors[0].message);
        setLoading(false);
        return;
      }
    }

    try {
      if (tab === 'login') {
        const { error } = await signIn(email, password);
        if (error) {
          if (error.message.includes('Invalid login credentials')) {
              setError('Adresse e-mail ou mot de passe incorrect. Veuillez réessayer.');
          } else {
            setError(error.message);
          }
        }
      } else {
        const parsedRole = signupRoleSchema.safeParse(signupRole);
        if (!parsedRole.success) {
          setError('Veuillez choisir un rôle.');
          setLoading(false);
          return;
        }

        const { error } = await signUp(email, password);
        if (error) {
          if (error.message.includes('User already registered')) {
              setError('Un compte existe déjà avec cette adresse e-mail. Veuillez vous connecter.');
          } else {
            setError(error.message);
          }
        } else {
          // New account: go straight to onboarding
          navigate('/onboarding', { replace: true, state: { prefRole: parsedRole.data } });
        }
      }
    } catch (err) {
      setError('Une erreur est survenue. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader
        title="Connexion"
        subtitle="Accède à ton espace"
      />

      {/* Form */}
      <motion.main
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex-1 px-5 pb-8"
      >
        <div className="mx-auto w-full max-w-md">
          <Card className="rounded-2xl border-border bg-card p-5">
            <Tabs
              value={tab}
              onValueChange={(v) => {
                const next = v === 'signup' ? 'signup' : 'login';
                setTab(next);
                setError(null);
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Se connecter</TabsTrigger>
                <TabsTrigger value="signup">Créer un compte</TabsTrigger>
              </TabsList>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    type="email"
                    placeholder="Adresse e-mail"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="pl-12 h-12"
                    autoComplete="email"
                  />
                </div>

                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    type="password"
                    placeholder="Mot de passe"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-12 h-12"
                    autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  />
                </div>

                <TabsContent value="signup" className="m-0">
                  <div className="rounded-xl border border-border bg-background/40 p-4">
                    <p className="text-sm font-semibold text-foreground">Je suis</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Choisis ton rôle. Les droits seront appliqués après validation dans l’onboarding.
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant={signupRole === 'manager' ? 'default' : 'secondary'}
                        onClick={() => setSignupRole('manager')}
                      >
                        Manager
                      </Button>
                      <Button
                        type="button"
                        variant={signupRole === 'equipe' ? 'default' : 'secondary'}
                        onClick={() => setSignupRole('equipe')}
                      >
                        Équipe
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                {error ? (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg"
                  >
                    {error}
                  </motion.div>
                ) : null}

                <Button type="submit" disabled={loading} className="w-full h-12 text-base">
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      {tab === 'login' ? 'Se connecter' : 'Continuer'}
                      <ArrowRight className="w-5 h-5 ml-2" />
                    </>
                  )}
                </Button>
              </form>
            </Tabs>
          </Card>
        </div>
      </motion.main>
    </div>
  );
};

export default Auth;
