import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, Mail, Lock, User, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { z } from 'zod';
import {
  DISPLAY_NAME_STORAGE_KEY,
  FIRST_NAME_STORAGE_KEY,
  setStoredFirstName,
  setStoredString,
} from '@/lib/weatherPrefs';

const emailSchema = z.string().email('Veuillez saisir une adresse e-mail valide');
const passwordSchema = z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères');

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signIn, signUp, loading: authLoading } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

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
      if (isLogin) {
        const { error } = await signIn(email, password);
        if (error) {
          if (error.message.includes('Invalid login credentials')) {
              setError('Adresse e-mail ou mot de passe incorrect. Veuillez réessayer.');
          } else {
            setError(error.message);
          }
        }
      } else {
        // Seed local onboarding from signup input (POC: stored on device)
        const seeded = displayName.trim();
        if (seeded) {
          setStoredString(DISPLAY_NAME_STORAGE_KEY, seeded);
          // Best-effort first name extraction
          const first = seeded.split(' ')[0]?.trim();
          if (first) setStoredFirstName(first);
        }

        const { error } = await signUp(email, password, displayName || undefined);
        if (error) {
          if (error.message.includes('User already registered')) {
              setError('Un compte existe déjà avec cette adresse e-mail. Veuillez vous connecter.');
          } else {
            setError(error.message);
          }
        } else {
          // New account: go straight to onboarding
          navigate('/onboarding', { replace: true });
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
      {/* Header */}
      <header className="safe-top px-6 py-8 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-primary flex items-center justify-center"
        >
          <Sparkles className="w-8 h-8 text-primary-foreground" />
        </motion.div>
        <motion.h1
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="text-2xl font-bold text-foreground"
        >
          NovaRetail
        </motion.h1>
        <motion.p
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="text-muted-foreground mt-1"
        >
          Actions intelligentes pour responsables de magasin
        </motion.p>
      </header>

      {/* Form */}
      <motion.main
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex-1 px-6 pb-8"
      >
        <div className="max-w-md mx-auto">
          <h2 className="text-xl font-semibold text-foreground mb-6">
            {isLogin ? 'Se connecter' : 'Créer un compte'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Nom d’affichage"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="pl-12 h-12"
                />
              </div>
            )}

            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                type="email"
                placeholder="Adresse e-mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="pl-12 h-12"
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
              />
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg"
              >
                {error}
              </motion.div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 text-base"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {isLogin ? 'Se connecter' : 'Créer le compte'}
                  <ArrowRight className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
              }}
              className="text-primary font-medium"
            >
              {isLogin
                ? "Pas de compte ? Créer un compte"
                : 'Déjà un compte ? Se connecter'}
            </button>
          </div>
        </div>
      </motion.main>
    </div>
  );
};

export default Auth;
