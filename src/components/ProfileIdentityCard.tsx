import { useState, useRef } from "react";
import { Camera, Loader2, Trash2, Store, PencilLine, X, Save, LogOut, UserCog } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { motion } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Le prénom est requis").max(30, "30 caractères maximum"),
  lastName: z.string().trim().max(30, "30 caractères maximum").optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface ProfileIdentityCardProps {
  roleLabel: string;
  storeName: string;
  storesLoading: boolean;
  onSignOut: () => void;
  signingOut?: boolean;
}

export function ProfileIdentityCard({ roleLabel, storeName, storesLoading, onSignOut, signingOut }: ProfileIdentityCardProps) {
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const avatarUrl = (profile as any)?.avatar_url as string | null;

  const initials = [profile?.first_name, profile?.last_name]
    .filter(Boolean)
    .map((n) => n!.charAt(0).toUpperCase())
    .join("")
    || (user?.email?.charAt(0).toUpperCase() ?? "?");

  const displayName = (() => {
    const parts = [profile?.first_name, profile?.last_name].map(s => (s ?? "").trim()).filter(Boolean);
    if (parts.length) return parts.join(" ");
    const dn = (profile?.display_name ?? "").trim();
    if (dn) return dn;
    return user?.email?.split("@")[0] ?? "Profil";
  })();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: (profile?.first_name ?? "").trim(),
      lastName: (profile?.last_name ?? "").trim(),
    },
    mode: "onChange",
  });

  const prevFirstName = useRef(profile?.first_name);
  const prevLastName = useRef(profile?.last_name);
  if (profile?.first_name !== prevFirstName.current || profile?.last_name !== prevLastName.current) {
    prevFirstName.current = profile?.first_name;
    prevLastName.current = profile?.last_name;
    form.reset({
      firstName: (profile?.first_name ?? "").trim(),
      lastName: (profile?.last_name ?? "").trim(),
    });
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Format invalide", description: "Veuillez choisir une image.", variant: "destructive" });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "Fichier trop volumineux", description: "Maximum 2 Mo.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("user_id", user.id);
      if (updateError) throw updateError;
      await refreshProfile();
      toast({ title: "Photo mise à jour" });
    } catch (err: any) {
      console.error("avatar upload failed", err);
      toast({ title: "Échec de l'envoi", description: "Veuillez réessayer.", variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteAvatar = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      const { data: files } = await supabase.storage.from("avatars").list(user.id);
      if (files && files.length > 0) {
        await supabase.storage.from("avatars").remove(files.map((f) => `${user.id}/${f.name}`));
      }
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("user_id", user.id);
      if (error) throw error;
      await refreshProfile();
      toast({ title: "Photo supprimée" });
    } catch (err: any) {
      console.error("avatar delete failed", err);
      toast({ title: "Échec de la suppression", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const onSubmit = async (values: ProfileFormValues) => {
    setSaving(true);
    try {
      if (!user) return;
      const { error } = await supabase
        .from("profiles")
        .update({ first_name: values.firstName.trim(), last_name: (values.lastName ?? "").trim() })
        .eq("user_id", user.id);
      if (error) throw error;
      await refreshProfile();
      toast({ title: "Profil mis à jour" });
      setEditing(false);
    } catch {
      toast({ title: "Échec de la mise à jour", description: "Veuillez réessayer." });
    } finally {
      setSaving(false);
    }
  };

  const avatarBusy = uploading || deleting;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full overflow-hidden"
      style={{ maxWidth: "100%" }}
    >
      <Card className="relative border-border w-full" style={{ overflow: "hidden", maxWidth: "100%" }}>
        {/* Gradient accent */}
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/60 to-info" />

        {/* Identity header */}
        <div className="px-6 pt-7 pb-5 overflow-hidden">
          <div className="flex items-center gap-4 min-w-0">
            {/* Avatar */}
            <div className="relative group shrink-0">
              <Avatar className="w-14 h-14 text-base border-2 border-border">
                <AvatarImage src={avatarUrl ?? undefined} alt="Photo de profil" />
                <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer disabled:cursor-wait"
                aria-label="Changer la photo"
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 text-white animate-spin" />
                ) : (
                  <Camera className="w-4 h-4 text-white" />
                )}
              </button>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <p className="font-bold text-foreground text-lg leading-tight truncate max-w-full">
                    {authLoading ? (
                      <span className="inline-block h-5 w-36 rounded bg-secondary animate-pulse" />
                    ) : (
                      displayName
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground mt-0.5 truncate">{roleLabel}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing((v) => !v)}
                  aria-label={editing ? "Fermer l'édition" : "Modifier le profil"}
                  className="text-muted-foreground shrink-0 -mt-1"
                >
                  {editing ? <X className="w-5 h-5" /> : <PencilLine className="w-5 h-5" />}
                </Button>
              </div>
              <div className="flex items-center gap-3 mt-1.5">
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs text-primary hover:underline disabled:opacity-50"
                >
                  {avatarUrl ? "Changer la photo" : "Ajouter une photo"}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    disabled={avatarBusy}
                    onClick={handleDeleteAvatar}
                    className="text-xs text-destructive hover:underline disabled:opacity-50"
                  >
                    Supprimer
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Details rows */}
        <div className="border-t border-border divide-y divide-border overflow-hidden max-w-full">
          <div className="px-6 py-3 flex items-center gap-3 overflow-hidden min-w-0">
            <Store className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-16 shrink-0">Magasin</span>
            {storesLoading ? (
              <span className="inline-block h-4 w-28 rounded bg-secondary animate-pulse" />
            ) : (
              <span className="text-sm text-foreground truncate flex-1 min-w-0">{storeName}</span>
            )}
          </div>
          <div className="px-6 py-3 flex items-center gap-3 overflow-hidden min-w-0">
            <UserCog className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium w-16 shrink-0">Email</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="text-sm text-foreground truncate flex-1 min-w-0 cursor-default">{user?.email ?? "—"}</span>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs break-all">
                  <p>{user?.email ?? "—"}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {/* Edit form */}
        {editing && (
          <div className="px-6 py-5 border-t border-border bg-muted/20">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Prénom</FormLabel>
                        <FormControl>
                          <Input placeholder="Ex : Julie" autoComplete="given-name" className="h-11" {...field} />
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
                        <FormLabel className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Nom</FormLabel>
                        <FormControl>
                          <Input placeholder="Ex : Dupont" autoComplete="family-name" className="h-11" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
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
                  <Button type="submit" size="sm" disabled={saving || !form.formState.isValid}>
                    <Save className="w-4 h-4 mr-2" />
                    {saving ? "Enregistrement…" : "Enregistrer"}
                  </Button>
                </div>
              </form>
            </Form>
          </div>
        )}

        {/* Account actions */}
        <div className="px-6 py-4 border-t border-border bg-muted/30 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 overflow-hidden">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="secondary" size="sm" disabled={deletingAccount} className="w-full">
                <LogOut className="w-4 h-4 mr-2 shrink-0" />
                <span className="truncate">Déconnexion</span>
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
                <AlertDialogAction onClick={onSignOut}>Déconnexion</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" disabled={deletingAccount || signingOut} className="w-full">
                <Trash2 className="w-4 h-4 mr-2 shrink-0" />
                <span className="truncate">Supprimer</span>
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
                    setDeletingAccount(true);
                    try {
                      const { error } = await supabase.functions.invoke("delete-account", { body: {} });
                      if (error) throw error;
                      onSignOut();
                    } catch (e) {
                      console.error("delete account failed", e);
                      toast({ title: "Suppression impossible", description: "Veuillez réessayer.", variant: "destructive" });
                    } finally {
                      setDeletingAccount(false);
                    }
                  }}
                >
                  Supprimer définitivement
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleUpload}
        />
      </Card>
    </motion.div>
  );
}
