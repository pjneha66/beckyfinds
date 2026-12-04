const stubbsPhoto = 'https://static.cricbuzz.com/a/img/v1/i1/c846116/tristan-stubbs.jpg?d=low&p=gthumb';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/studio/player-photos/tristan-stubbs') {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== 'GET') return new Response(null, {status:405, headers:{Allow:'GET'}});
    try {
      const photo = await fetch(stubbsPhoto,{redirect:'error',signal:AbortSignal.timeout(6000)});
      if (!photo.ok || !/^image\/jpeg\b/i.test(photo.headers.get('Content-Type') ?? '')) {
        return new Response(null,{status:502});
      }
      return new Response(photo.body,{headers:{
        'Content-Type':'image/jpeg',
        'Cache-Control':'public, max-age=86400',
        'Access-Control-Allow-Origin':'*',
        'X-Content-Type-Options':'nosniff'
      }});
    } catch {
      return new Response(null,{status:502});
    }
  }
};
