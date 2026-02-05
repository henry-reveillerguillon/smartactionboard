 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 const corsHeaders = {
   "Access-Control-Allow-Origin": "*",
   "Access-Control-Allow-Headers":
     "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
 };
 
 interface PushPayload {
   title: string;
   body: string;
   icon?: string;
   badge?: string;
   tag?: string;
   data?: Record<string, unknown>;
 }
 
 // Helper functions
 function base64UrlDecode(str: string): Uint8Array {
   const padding = "=".repeat((4 - (str.length % 4)) % 4);
   const base64 = (str + padding).replace(/-/g, "+").replace(/_/g, "/");
   const rawData = atob(base64);
   return Uint8Array.from(rawData, (c) => c.charCodeAt(0));
 }
 
 function base64UrlEncode(data: Uint8Array | ArrayBuffer): string {
   const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
   let binary = "";
   for (let i = 0; i < bytes.byteLength; i++) {
     binary += String.fromCharCode(bytes[i]);
   }
   return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
 }
 
 function toBuffer(data: Uint8Array): ArrayBuffer {
   // Create a new ArrayBuffer copy to ensure correct type
   const buffer = new ArrayBuffer(data.byteLength);
   new Uint8Array(buffer).set(data);
   return buffer;
 }
 
 function concatUint8Arrays(...arrays: Uint8Array[]): Uint8Array {
   const totalLength = arrays.reduce((acc, arr) => acc + arr.length, 0);
   const result = new Uint8Array(totalLength);
   let offset = 0;
   for (const arr of arrays) {
     result.set(arr, offset);
     offset += arr.length;
   }
   return result;
 }
 
 // HKDF functions
 async function hkdfExtract(salt: Uint8Array, ikm: Uint8Array): Promise<Uint8Array> {
   const saltKey = await crypto.subtle.importKey(
     "raw",
     toBuffer(salt.length ? salt : new Uint8Array(32)),
     { name: "HMAC", hash: "SHA-256" },
     false,
     ["sign"]
   );
   const prk = await crypto.subtle.sign("HMAC", saltKey, toBuffer(ikm));
   return new Uint8Array(prk);
 }
 
 async function hkdfExpand(prk: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
   const key = await crypto.subtle.importKey(
     "raw",
     toBuffer(prk),
     { name: "HMAC", hash: "SHA-256" },
     false,
     ["sign"]
   );
   
   const result = new Uint8Array(length);
   let t = new Uint8Array(0);
   let offset = 0;
   let counter = 1;
   
   while (offset < length) {
     const input = concatUint8Arrays(t, info, new Uint8Array([counter]));
     t = new Uint8Array(await crypto.subtle.sign("HMAC", key, toBuffer(input)));
     const toCopy = Math.min(t.length, length - offset);
     result.set(t.slice(0, toCopy), offset);
     offset += toCopy;
     counter++;
   }
   
   return result;
 }
 
 // Convert DER signature to raw format (64 bytes)
 function derToRaw(signature: Uint8Array): Uint8Array {
   if (signature.length === 64) return signature;
   if (signature[0] !== 0x30) return signature;
   
   let offset = 2;
   if (signature[1] & 0x80) offset += signature[1] & 0x7f;
   
   if (signature[offset] !== 0x02) return signature;
   const rLength = signature[offset + 1];
   let rStart = offset + 2;
   let r = signature.slice(rStart, rStart + rLength);
   if (r[0] === 0) r = r.slice(1);
   
   offset = rStart + rLength;
   if (signature[offset] !== 0x02) return signature;
   const sLength = signature[offset + 1];
   let sStart = offset + 2;
   let s = signature.slice(sStart, sStart + sLength);
   if (s[0] === 0) s = s.slice(1);
   
   const raw = new Uint8Array(64);
   raw.set(r, 32 - r.length);
   raw.set(s, 64 - s.length);
   return raw;
 }
 
 async function createVapidHeaders(
   audience: string,
   subject: string,
   publicKey: string,
   privateKey: string
 ): Promise<{ authorization: string; cryptoKey: string }> {
   const now = Math.floor(Date.now() / 1000);
   const exp = now + 12 * 60 * 60;
   
   const header = { typ: "JWT", alg: "ES256" };
   const payload = { aud: audience, exp, sub: subject };
   
   const headerB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(header)));
   const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
   const unsignedToken = `${headerB64}.${payloadB64}`;
   
   const privateKeyBytes = base64UrlDecode(privateKey);
   const cryptoKey = await crypto.subtle.importKey(
     "pkcs8",
     toBuffer(privateKeyBytes),
     { name: "ECDSA", namedCurve: "P-256" },
     false,
     ["sign"]
   );
   
   const signature = await crypto.subtle.sign(
     { name: "ECDSA", hash: "SHA-256" },
     cryptoKey,
     new TextEncoder().encode(unsignedToken)
   );
   
   const rawSignature = derToRaw(new Uint8Array(signature));
   const jwt = `${unsignedToken}.${base64UrlEncode(rawSignature)}`;
   
   return {
     authorization: `vapid t=${jwt}, k=${publicKey}`,
     cryptoKey: `p256ecdsa=${publicKey}`,
   };
 }
 
 async function encryptPayload(
   payload: Uint8Array,
   p256dhKey: string,
   authSecret: string
 ): Promise<Uint8Array> {
   const localKeyPair = await crypto.subtle.generateKey(
     { name: "ECDH", namedCurve: "P-256" },
     true,
     ["deriveBits"]
   );
   
   const subscriberPubKeyBytes = base64UrlDecode(p256dhKey);
   const subscriberPubKey = await crypto.subtle.importKey(
     "raw",
     toBuffer(subscriberPubKeyBytes),
     { name: "ECDH", namedCurve: "P-256" },
     false,
     []
   );
   
   const sharedSecret = await crypto.subtle.deriveBits(
     { name: "ECDH", public: subscriberPubKey },
     localKeyPair.privateKey,
     256
   );
   
   const localPubKey = await crypto.subtle.exportKey("raw", localKeyPair.publicKey);
   const localPubKeyBytes = new Uint8Array(localPubKey);
   const authBytes = base64UrlDecode(authSecret);
   const salt = crypto.getRandomValues(new Uint8Array(16));
   
   const ikm = await hkdfExtract(authBytes, new Uint8Array(sharedSecret));
   const keyInfo = concatUint8Arrays(
     new TextEncoder().encode("WebPush: info\0"),
     subscriberPubKeyBytes,
     localPubKeyBytes
   );
   const prk = await hkdfExpand(ikm, keyInfo, 32);
   
   const contentKey = await hkdfExtract(salt, prk);
   const cekInfo = new TextEncoder().encode("Content-Encoding: aes128gcm\0");
   const cek = await hkdfExpand(contentKey, cekInfo, 16);
   
   const nonceInfo = new TextEncoder().encode("Content-Encoding: nonce\0");
   const nonce = await hkdfExpand(contentKey, nonceInfo, 12);
   
   const aesKey = await crypto.subtle.importKey(
     "raw",
     toBuffer(cek),
     { name: "AES-GCM" },
     false,
     ["encrypt"]
   );
   
   const paddedPayload = concatUint8Arrays(payload, new Uint8Array([2]));
   const encrypted = await crypto.subtle.encrypt(
     { name: "AES-GCM", iv: toBuffer(nonce) },
     aesKey,
     toBuffer(paddedPayload)
   );
   
   const rs = new Uint8Array(4);
   new DataView(rs.buffer).setUint32(0, 4096, false);
   
   const header = concatUint8Arrays(
     salt,
     rs,
     new Uint8Array([65]),
     localPubKeyBytes
   );
   
   return concatUint8Arrays(header, new Uint8Array(encrypted));
 }
 
 async function sendWebPush(
   subscription: { endpoint: string; p256dh: string; auth: string },
   payload: PushPayload,
   vapidPublicKey: string,
   vapidPrivateKey: string,
   vapidSubject: string
 ): Promise<boolean> {
   try {
     const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
     const endpointUrl = new URL(subscription.endpoint);
     const audience = `${endpointUrl.protocol}//${endpointUrl.host}`;
     
     const vapidHeaders = await createVapidHeaders(
       audience,
       vapidSubject,
       vapidPublicKey,
       vapidPrivateKey
     );
     
     const encrypted = await encryptPayload(
       payloadBytes,
       subscription.p256dh,
       subscription.auth
     );
     
     // Convert Uint8Array to ArrayBuffer for fetch body
     const bodyBuffer = toBuffer(encrypted);
     
     const response = await fetch(subscription.endpoint, {
       method: "POST",
       headers: {
         "Content-Type": "application/octet-stream",
         "Content-Encoding": "aes128gcm",
         "TTL": "86400",
         "Authorization": vapidHeaders.authorization,
         "Crypto-Key": vapidHeaders.cryptoKey,
       },
       body: bodyBuffer,
     });
     
     if (!response.ok) {
       const text = await response.text();
       console.error(`Push failed (${response.status}): ${text}`);
       if (response.status === 410 || response.status === 404) {
         return false;
       }
     } else {
       await response.text();
       console.log(`Push sent to ${subscription.endpoint.slice(0, 50)}...`);
     }
     
     return response.ok || response.status >= 500;
   } catch (err) {
     console.error(`Push error:`, err);
     return true;
   }
 }
 
 Deno.serve(async (req) => {
   if (req.method === "OPTIONS") {
     return new Response("ok", { headers: corsHeaders });
   }
 
   try {
     const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
     const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
     const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY")!;
     const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY")!;
     const vapidSubject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com";
 
     if (!vapidPublicKey || !vapidPrivateKey) {
       console.error("VAPID keys not configured");
       return new Response(JSON.stringify({ error: "VAPID keys not configured" }), {
         status: 500,
         headers: { ...corsHeaders, "Content-Type": "application/json" },
       });
     }
 
     const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
 
     const body = await req.json();
     const { user_id, title, message, type, action_id, url } = body;
 
     if (!user_id || !title || !message) {
       return new Response(
         JSON.stringify({ error: "Missing required fields: user_id, title, message" }),
         { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
       );
     }
 
     const { data: subscriptions, error: subError } = await supabaseAdmin
       .from("push_subscriptions")
       .select("id, endpoint, p256dh, auth")
       .eq("user_id", user_id);
 
     if (subError) {
       console.error("Failed to fetch subscriptions:", subError);
       return new Response(JSON.stringify({ error: subError.message }), {
         status: 500,
         headers: { ...corsHeaders, "Content-Type": "application/json" },
       });
     }
 
     if (!subscriptions || subscriptions.length === 0) {
       console.log(`No push subscriptions found for user ${user_id}`);
       return new Response(JSON.stringify({ success: true, sent: 0, message: "No subscriptions" }), {
         headers: { ...corsHeaders, "Content-Type": "application/json" },
       });
     }
 
     console.log(`Found ${subscriptions.length} subscriptions for user ${user_id}`);
 
     const payload: PushPayload = {
       title,
       body: message,
       icon: "/favicon.ico",
       badge: "/favicon.ico",
       tag: type || "notification",
       data: { url: url || "/notifications", action_id, type },
     };
 
     const expiredSubscriptionIds: string[] = [];
     let sentCount = 0;
 
     for (const sub of subscriptions) {
       const success = await sendWebPush(
         { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
         payload,
         vapidPublicKey,
         vapidPrivateKey,
         vapidSubject
       );
 
       if (success) {
         sentCount++;
       } else {
         expiredSubscriptionIds.push(sub.id);
       }
     }
 
     if (expiredSubscriptionIds.length > 0) {
       console.log(`Removing ${expiredSubscriptionIds.length} expired subscriptions`);
       await supabaseAdmin.from("push_subscriptions").delete().in("id", expiredSubscriptionIds);
     }
 
     console.log(`Push notifications sent: ${sentCount}/${subscriptions.length}`);
 
     return new Response(
       JSON.stringify({ success: true, sent: sentCount, total: subscriptions.length }),
       { headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
   } catch (err) {
     console.error("send-push-notification error:", err);
     return new Response(JSON.stringify({ error: "Internal server error" }), {
       status: 500,
       headers: { ...corsHeaders, "Content-Type": "application/json" },
     });
   }
 });