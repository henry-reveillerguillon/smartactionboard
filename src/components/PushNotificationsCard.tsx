 import { Smartphone, Bell, BellOff, Loader2 } from "lucide-react";
 import { Switch } from "@/components/ui/switch";
 import { Label } from "@/components/ui/label";
 import { Button } from "@/components/ui/button";
 import { usePushNotifications } from "@/hooks/usePushNotifications";
 import { motion } from "framer-motion";
 import { toast } from "@/hooks/use-toast";
 
 export function PushNotificationsCard() {
   const {
     isSupported,
     isSubscribed,
     isLoading,
     permission,
     subscribe,
     unsubscribe,
   } = usePushNotifications();
 
   const handleToggle = async (checked: boolean) => {
     if (checked) {
       const success = await subscribe();
       if (success) {
         toast({
           title: "Push activées",
           description: "Vous recevrez les alertes même hors de l'app.",
         });
       } else if (permission === "denied") {
         toast({
           title: "Notifications bloquées",
           description: "Autorisez les notifications dans les paramètres de votre navigateur.",
           variant: "destructive",
         });
       } else {
         toast({
           title: "Erreur",
           description: "Impossible d'activer les push notifications.",
           variant: "destructive",
         });
       }
     } else {
       const success = await unsubscribe();
       if (success) {
         toast({
           title: "Push désactivées",
           description: "Vous ne recevrez plus de notifications push.",
         });
       }
     }
   };
 
   // Don't render if push notifications are not supported
   if (!isSupported) {
     return null;
   }
 
   return (
     <motion.section
       initial={{ opacity: 0, y: 8 }}
       animate={{ opacity: 1, y: 0 }}
       transition={{ delay: 0.24 }}
       className="bg-card rounded-2xl p-5 border border-border"
     >
       <div className="flex items-center gap-3 mb-4">
         <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
           <Smartphone className="w-5 h-5 text-primary" />
         </div>
         <div>
           <h2 className="font-semibold text-foreground">Notifications push</h2>
           <p className="text-sm text-muted-foreground">Alertes hors de l'app</p>
         </div>
       </div>
 
       <div className="flex items-center justify-between gap-3 py-2">
         <div className="flex items-start gap-3 min-w-0">
           {isSubscribed ? (
             <Bell className="w-5 h-5 text-success mt-0.5 shrink-0" />
           ) : (
             <BellOff className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
           )}
           <div className="min-w-0">
             <Label htmlFor="push-toggle" className="font-medium text-foreground cursor-pointer">
               {isSubscribed ? "Activées" : "Désactivées"}
             </Label>
             <p className="text-sm text-muted-foreground">
               {permission === "denied"
                 ? "Notifications bloquées par le navigateur"
                 : isSubscribed
                 ? "Recevez les alertes même quand l'app est fermée"
                 : "Activez pour ne rien manquer"}
             </p>
           </div>
         </div>
 
         {isLoading ? (
           <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
         ) : permission === "denied" ? (
           <Button
             variant="secondary"
             size="sm"
             onClick={() => {
               toast({
                 title: "Débloquer les notifications",
                 description: "Cliquez sur l'icône du cadenas dans la barre d'adresse, puis autorisez les notifications.",
               });
             }}
           >
             Débloquer
           </Button>
         ) : (
           <Switch
             id="push-toggle"
             checked={isSubscribed}
             onCheckedChange={handleToggle}
             disabled={isLoading}
           />
         )}
       </div>
     </motion.section>
   );
 }