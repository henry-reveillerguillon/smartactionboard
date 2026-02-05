 // Service Worker for Push Notifications
 
 self.addEventListener('push', (event) => {
   if (!event.data) return;
 
   try {
     const data = event.data.json();
     const { title, body, icon, badge, tag, data: notificationData } = data;
 
     const options = {
       body: body || '',
       icon: icon || '/favicon.ico',
       badge: badge || '/favicon.ico',
       tag: tag || 'default',
       data: notificationData || {},
       vibrate: [100, 50, 100],
       requireInteraction: false,
     };
 
     event.waitUntil(
       self.registration.showNotification(title || 'Notification', options)
     );
   } catch (err) {
     console.error('Push event error:', err);
   }
 });
 
 self.addEventListener('notificationclick', (event) => {
   event.notification.close();
 
   const urlToOpen = event.notification.data?.url || '/';
 
   event.waitUntil(
     clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
       // Check if there is already a window/tab open with the target URL
       for (const client of windowClients) {
         if (client.url.includes(urlToOpen) && 'focus' in client) {
           return client.focus();
         }
       }
       // If not, open a new window
       if (clients.openWindow) {
         return clients.openWindow(urlToOpen);
       }
     })
   );
 });
 
 self.addEventListener('pushsubscriptionchange', (event) => {
   console.log('Push subscription changed');
 });