// Cloudflare Pages middleware for SPA routing
export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);

  // Handle static assets - let them pass through
  if (url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/lovable-uploads/') ||
      url.pathname.endsWith('.css') ||
      url.pathname.endsWith('.js') ||
      url.pathname.endsWith('.png') ||
      url.pathname.endsWith('.jpg') ||
      url.pathname.endsWith('.ico') ||
      url.pathname.endsWith('.svg') ||
      url.pathname.startsWith('/favicon')) {
    return next();
  }

  // Handle SPA routes - serve index.html for app routes
  const spaRoutes = ['/admin', '/contact', '/services', '/security-examples'];
  const isAppRoute = spaRoutes.some(route =>
    url.pathname === route || url.pathname.startsWith(route + '/')
  );

  if (isAppRoute || (url.pathname !== '/' && !url.pathname.startsWith('/api/'))) {
    // Fetch index.html and serve it
    const indexResponse = await context.env.ASSETS.fetch(new URL('/index.html', request.url));

    // Create new response with proper headers
    const response = new Response(indexResponse.body, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Frame-Options': 'SAMEORIGIN',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
      }
    });

    return response;
  }

  return next();
}
