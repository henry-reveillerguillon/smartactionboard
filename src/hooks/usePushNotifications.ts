 import { useState, useEffect, useCallback } from "react";
 import { supabase } from "@/integrations/supabase/client";
 import { useAuth } from "@/hooks/useAuth";
 
 // Get VAPID public key from env or fallback
 const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;
 
 function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
   const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
   const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
   const rawData = window.atob(base64);
   const outputArray = new Uint8Array(rawData.length);
   for (let i = 0; i < rawData.length; ++i) {
     outputArray[i] = rawData.charCodeAt(i);
   }
   // Return ArrayBuffer to satisfy BufferSource type requirements
   return outputArray.buffer.slice(0) as ArrayBuffer;
 }
 
 export function usePushNotifications() {
   const { user } = useAuth();
   const [isSupported, setIsSupported] = useState(false);
   const [isSubscribed, setIsSubscribed] = useState(false);
   const [isLoading, setIsLoading] = useState(true);
   const [permission, setPermission] = useState<NotificationPermission>("default");
 
   // Check if push notifications are supported
   useEffect(() => {
     const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
     setIsSupported(supported);
     if (supported) {
       setPermission(Notification.permission);
     }
   }, []);
 
   // Check current subscription status
   const checkSubscription = useCallback(async () => {
     if (!isSupported || !user?.id) {
       setIsLoading(false);
       return;
     }
 
     try {
       const registration = await navigator.serviceWorker.ready;
        const subscription = await (registration as any).pushManager.getSubscription();
 
       if (subscription) {
         // Check if this subscription exists in our database
         const { data } = await supabase
           .from("push_subscriptions")
           .select("id")
           .eq("user_id", user.id)
           .eq("endpoint", subscription.endpoint)
           .maybeSingle();
 
         setIsSubscribed(!!data);
       } else {
         setIsSubscribed(false);
       }
     } catch (err) {
       console.error("Error checking push subscription:", err);
       setIsSubscribed(false);
     } finally {
       setIsLoading(false);
     }
   }, [isSupported, user?.id]);
 
   useEffect(() => {
     checkSubscription();
   }, [checkSubscription]);
 
   // Register service worker
   const registerServiceWorker = useCallback(async () => {
     if (!isSupported) return null;
 
     try {
       const registration = await navigator.serviceWorker.register("/sw.js", {
         scope: "/",
       });
       await navigator.serviceWorker.ready;
       return registration;
     } catch (err) {
       console.error("Service worker registration failed:", err);
       return null;
     }
   }, [isSupported]);
 
   // Subscribe to push notifications
   const subscribe = useCallback(async () => {
     if (!isSupported || !user?.id || !VAPID_PUBLIC_KEY) {
       console.error("Push notifications not supported or VAPID key missing");
       return false;
     }
 
     setIsLoading(true);
 
     try {
       // Request notification permission
       const permissionResult = await Notification.requestPermission();
       setPermission(permissionResult);
 
       if (permissionResult !== "granted") {
         console.log("Notification permission denied");
         setIsLoading(false);
         return false;
       }
 
       // Register service worker
       const registration = await registerServiceWorker();
       if (!registration) {
         setIsLoading(false);
         return false;
       }
 
       // Subscribe to push manager
       const subscription = await (registration as any).pushManager.subscribe({
         userVisibleOnly: true,
         applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
       });
 
       // Extract keys
       const subscriptionJson = subscription.toJSON();
       const p256dh = subscriptionJson.keys?.p256dh || "";
       const auth = subscriptionJson.keys?.auth || "";
 
       // Save to database
       const { error } = await supabase.from("push_subscriptions").upsert(
         {
           user_id: user.id,
           endpoint: subscription.endpoint,
           p256dh,
           auth,
         },
         { onConflict: "user_id,endpoint" }
       );
 
       if (error) {
         console.error("Failed to save push subscription:", error);
         setIsLoading(false);
         return false;
       }
 
       setIsSubscribed(true);
       setIsLoading(false);
       return true;
     } catch (err) {
       console.error("Push subscription failed:", err);
       setIsLoading(false);
       return false;
     }
   }, [isSupported, user?.id, registerServiceWorker]);
 
   // Unsubscribe from push notifications
   const unsubscribe = useCallback(async () => {
     if (!user?.id) return false;
 
     setIsLoading(true);
 
     try {
       const registration = await navigator.serviceWorker.ready;
       const subscription = await (registration as any).pushManager.getSubscription();
 
       if (subscription) {
         // Remove from database
         await supabase
           .from("push_subscriptions")
           .delete()
           .eq("user_id", user.id)
           .eq("endpoint", subscription.endpoint);
 
         // Unsubscribe from push manager
         await subscription.unsubscribe();
       }
 
       setIsSubscribed(false);
       setIsLoading(false);
       return true;
     } catch (err) {
       console.error("Push unsubscription failed:", err);
       setIsLoading(false);
       return false;
     }
   }, [user?.id]);
 
   return {
     isSupported,
     isSubscribed,
     isLoading,
     permission,
     subscribe,
     unsubscribe,
     checkSubscription,
   };
 }