self.addEventListener('push', function(event) {
  let data = { title: 'Trade Mate', body: 'DCA Contribution Reminder', icon: '/favicon.ico' };
  
  try {
    if (event.data) {
      data = JSON.parse(event.data.text());
    }
  } catch (e) {
    console.error('Error parsing push data:', e);
  }

  const options = {
    body: data.body,
    icon: data.icon || '/favicon.ico',
    badge: '/favicon.ico',
    vibrate: [100, 50, 100],
    data: { url: '/' },
    actions: [
      { action: 'open', title: 'Open Trade Mate' },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'Trade Mate', options)
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then(function(clientList) {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});
