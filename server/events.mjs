const clients = new Set()

export function addEventClient(response, headers = {}) {
  response.writeHead(200, {
    ...headers,
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  })
  response.write(`event: connected\ndata: ${JSON.stringify({ at: new Date().toISOString() })}\n\n`)
  clients.add(response)
  response.on('close', () => {
    clients.delete(response)
  })
}

export function broadcastEvent(event, payload) {
  const message = `event: ${event}\ndata: ${JSON.stringify({
    ...payload,
    at: new Date().toISOString(),
  })}\n\n`
  for (const client of clients) {
    client.write(message)
  }
}

export function getEventClientCount() {
  return clients.size
}
