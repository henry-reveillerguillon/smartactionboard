import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Store, User as UserIcon, PencilLine, Save, X, LogOut, Trash2 } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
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
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useStores } from "@/hooks/useStores";
import { supabase } from "@/integrations/supabase/client";
import { NotificationPreferencesCard } from "@/components/NotificationPreferencesCard";
import { PushNotificationsCard } from "@/components/PushNotificationsCard";
import { FeatureFlagsCard } from "@/components/FeatureFlagsCard";
import { ProfileAvatar } from "@/components/ProfileAvatar";

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Le prénom est requis").max(30, "30 caractères maximum"),
  lastName: z.string().trim().max(30, "30 caractères maximum").optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const Profile = () => {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, refreshProfile, signOut } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  const { stores, getStore } = useStores();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
    },
    mode: "onChange",
  });

  useEffect(() => {
    form.reset({
      firstName: (profile?.first_name ?? "").trim(),
      lastName: (profile?.last_name ?? "").trim(),
    });
  }, [form, profile?.first_name, profile?.last_name]);

  const onSubmit = async (values: ProfileFormValues) => {
    setSaving(true);
    try {
      const nextFirstName = values.firstName.trim();
      const nextLastName = (values.lastName ?? "").trim();

      if (!user) return;
      const { error } = await supabase
        .from("profiles")
        .update({ first_name: nextFirstName, last_name: nextLastName })
        .eq("user_id", user.id);
      if (error) throw error;

      await refreshProfile();
      toast({ title: "Profil mis à jour", description: "Nom synchronisé." });
      setEditing(false);
    } catch (e: any) {
      console.error("profile update failed", e);
      toast({ title: "Échec de la mise à jour", description: "Veuillez réessayer." });
    } finally {
      setSaving(false);
    }
  };

  const roleLabel = role === "manager" ? "Manager" : "Équipe";

  const store = useMemo(() => {
    const storeId = (profile?.store_id ?? "").trim();
    if (!storeId) return null;
    return getStore(storeId);
  }, [getStore, profile?.store_id]);

  const storeName = store?.label ?? "—";
  const displayName = useMemo(() => {
    const fn = (profile?.first_name ?? "").trim();
    if (fn) return fn;
    const dn = (profile?.display_name ?? "").trim();
    if (dn) return dn;
    return user?.email?.split("@")[0] ?? "Profil";
  }, [profile?.display_name, profile?.first_name, user?.email]);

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
    <div className="min-h-dvh bg-background text-foreground overflow-x-hidden">
      <AppHeader
        title="Profil"
        subtitle={roleLoading || authLoading ? "Chargement…" : `${roleLabel} • ${storeName}`}
        left={<SidebarTrigger className="mt-0.5" />}
        right={null}
      />

      <main className="px-4 sm:px-6 py-6 space-y-5 max-w-2xl mx-auto">
        <ProfileAvatar />

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <UserIcon className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">Nom</p>
                  <p className="font-semibold text-foreground truncate">
                    {authLoading ? (
                      <span className="inline-block h-5 w-40 rounded bg-secondary animate-pulse" />
                    ) : (
                      displayName
                    )}
                    <span className="text-muted-foreground font-medium"> — {roleLabel}</span>
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                    <Store className="w-4 h-4" />
                    {stores.length === 0 ? (
                      <span className="inline-block h-4 w-32 rounded bg-secondary animate-pulse" />
                    ) : (
                      <span className="truncate">{storeName}</span>
                    )}
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing((v) => !v)}
                  aria-label={editing ? "Fermer l’édition" : "Modifier le profil"}
                  className="text-muted-foreground"
                >
                  {editing ? <X className="w-5 h-5" /> : <PencilLine className="w-5 h-5" />}
                </Button>
              </div>

              {editing && (
                <div className="mt-4">
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Prénom</FormLabel>
                            <FormControl>
                              <Input placeholder="Ex : Julie" autoComplete="given-name" {...field} />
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
                              <Input placeholder="Ex : Dupont" autoComplete="family-name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            form.reset({
                              firstName: (profile?.first_name ?? "").trim(),
                              lastName: (profile?.last_name ?? "").trim(),
                            });
                            setEditing(false);
                          }}
                          disabled={saving}
                        >
                          Annuler
                        </Button>
                        <Button type="submit" disabled={saving || !form.formState.isValid}>
                          <Save className="w-4 h-4 mr-2" />
                          {saving ? "Enregistrement…" : "Enregistrer"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </div>
              )}
            </div>
          </div>
        </motion.section>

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
                      Vous devrez vous reconnecter pour accéder à l’application.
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

        <FeatureFlagsCard />

        <NotificationPreferencesCard />
 
         <PushNotificationsCard />
      </main>
    </div>
  );
};

export default Profile;
