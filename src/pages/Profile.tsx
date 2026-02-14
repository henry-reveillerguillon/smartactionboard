import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Trash2, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useStores } from "@/hooks/useStores";
import { supabase } from "@/integrations/supabase/client";
import { NotificationPreferencesCard } from "@/components/NotificationPreferencesCard";
import { PushNotificationsCard } from "@/components/PushNotificationsCard";
import { FeatureFlagsCard } from "@/components/FeatureFlagsCard";
import { ProfileIdentityCard } from "@/components/ProfileIdentityCard";

function DarkModeCard() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.06 }}
      className="bg-card rounded-2xl p-5 border border-border"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            {isDark ? <Moon className="w-5 h-5 text-primary" /> : <Sun className="w-5 h-5 text-primary" />}
          </div>
          <div>
            <h2 className="font-semibold text-foreground">Apparence</h2>
            <p className="text-sm text-muted-foreground">{isDark ? "Mode sombre activé" : "Mode clair activé"}</p>
          </div>
        </div>
        <Switch
          checked={isDark}
          onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
        />
      </div>
    </motion.section>
  );
}

const Profile = () => {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, getStore } = useStores();

  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const roleLabel = role === "manager" ? "Manager" : role === "siege" ? "Siège" : "Équipe";

  const store = useMemo(() => {
    const storeId = (profile?.store_id ?? "").trim();
    if (!storeId) return null;
    return getStore(storeId);
  }, [getStore, profile?.store_id]);

  const storeName = store?.label ?? "—";

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/auth", { replace: true });
    } catch (e) {
      console.error("signOut failed", e);
      toast({ title: "Déconnexion impossible", description: "Veuillez réessayer." });
    } finally {
      setSigningOut(false);
    }
  };

  const displayName = (() => {
    const parts = [profile?.first_name, profile?.last_name].map(s => (s ?? "").trim()).filter(Boolean);
    if (parts.length) return parts.join(" ");
    return user?.email?.split("@")[0] ?? "Profil";
  })();

  return (
    <div className="min-h-dvh bg-background text-foreground overflow-x-hidden">
      <header className="safe-top px-5 pb-5 pt-4 bg-gradient-to-b from-card to-card/80 border-b border-border/60 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <SidebarTrigger className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold text-foreground truncate tracking-tight">
              {authLoading ? (
                <span className="inline-block h-5 w-32 rounded bg-secondary animate-pulse" />
              ) : (
                displayName
              )}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5 truncate capitalize">
              {roleLoading ? "Chargement…" : `${roleLabel} • ${storeName}`}
            </p>
          </div>
        </div>
      </header>

      <main className="px-4 sm:px-6 py-6 space-y-5 max-w-2xl mx-auto">
        <ProfileIdentityCard
          roleLabel={roleLabel}
          storeName={storeName}
          storesLoading={stores.length === 0}
        />

        <DarkModeCard />

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-semibold text-foreground">Compte</h2>
              {(profile?.first_name || profile?.last_name) && (
                <p className="text-sm text-foreground mt-1 truncate">
                  {[profile?.first_name, profile?.last_name].filter(Boolean).join(" ")}
                </p>
              )}
              <p className="text-sm text-muted-foreground mt-0.5 truncate">{user?.email ?? "—"}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="secondary" disabled={deleting}>
                    <LogOut className="w-4 h-4 mr-2" />
                    Se déconnecter
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Se déconnecter ?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Vous devrez vous reconnecter pour accéder à l'application.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction onClick={handleSignOut}>Déconnexion</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={deleting || signingOut}>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Supprimer
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Supprimer votre compte ?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Cette action est irréversible. Vos données (profil, actions, notifications) seront supprimées.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={async () => {
                        if (!user) return;
                        setDeleting(true);
                        try {
                          const { error } = await supabase.functions.invoke("delete-account", {
                            body: {},
                          });
                          if (error) throw error;
                          await signOut();
                          navigate("/auth", { replace: true });
                        } catch (e) {
                          console.error("delete account failed", e);
                          toast({
                            title: "Suppression impossible",
                            description: "Veuillez réessayer.",
                            variant: "destructive",
                          });
                        } finally {
                          setDeleting(false);
                        }
                      }}
                    >
                      Supprimer définitivement
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </motion.section>

        {role !== "equipe" && <FeatureFlagsCard />}

        <NotificationPreferencesCard />

        <PushNotificationsCard />
      </main>
    </div>
  );
};

export default Profile;
