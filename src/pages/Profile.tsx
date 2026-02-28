import { useMemo, useState } from "react";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useStores } from "@/hooks/useStores";
import { NotificationPreferencesCard } from "@/components/NotificationPreferencesCard";
import { FeatureFlagsCard } from "@/components/FeatureFlagsCard";
import { ProfileIdentityCard } from "@/components/ProfileIdentityCard";
import { AppHeader } from "@/components/AppHeader";

function DarkModeCard() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 }}
    >
      <Card className="overflow-hidden border-border">
        <div className="px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2.5">
            {isDark ? <Moon className="w-4.5 h-4.5 text-muted-foreground" /> : <Sun className="w-4.5 h-4.5 text-muted-foreground" />}
            <h3 className="font-semibold text-foreground">Apparence</h3>
          </div>
        </div>

        <div className="p-6 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-foreground">{isDark ? "Mode sombre activé" : "Mode clair activé"}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Basculer entre le thème clair et sombre</p>
          </div>
          <Switch
            checked={isDark}
            onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
          />
        </div>
      </Card>
    </motion.div>
  );
}

const Profile = () => {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, getStore } = useStores();
  const { flags } = useFeatureFlags();

  const [signingOut, setSigningOut] = useState(false);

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

  return (
    <div className="min-h-dvh bg-background text-foreground overflow-x-hidden max-w-full">
      <AppHeader
        title="Profil"
        subtitle={roleLoading ? "Chargement…" : `${roleLabel} • ${storeName}`}
        left={<SidebarTrigger className="shrink-0 hidden md:flex" />}
      />

      <main className="px-4 sm:px-6 py-6 space-y-5 max-w-2xl mx-auto overflow-hidden">
        <ProfileIdentityCard
          roleLabel={roleLabel}
          storeName={storeName}
          storesLoading={stores.length === 0}
          onSignOut={handleSignOut}
          signingOut={signingOut}
        />

        <DarkModeCard />

        {role !== "equipe" && <FeatureFlagsCard />}
        {flags.in_app_notifications_enabled && <NotificationPreferencesCard />}
      </main>
    </div>
  );
};

export default Profile;
