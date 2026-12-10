export default {
  fetch(request) {
    const { pathname } = new URL(request.url)

    if (pathname === '/api/hello') {
      return Response.json({ message: 'Hello from Cloudflare Workers' })
    }

    return Response.json({ error: 'Not found' }, { status: 404 })
  },
} satisfies ExportedHandler<Env>
