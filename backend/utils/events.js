// Server-Sent Events hub: pushes live updates (positions, stats, refresh hints) to every open browser.
const clients = new Set();

function addClient(res) {
  clients.add(res);
  res.on('close', () => clients.delete(res));
}

function emit(event, data) {
  if (clients.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(payload);
}

// keep connections alive through proxies
setInterval(() => {
  for (const res of clients) res.write(': ping\n\n');
}, 25000).unref();

module.exports = { addClient, emit };