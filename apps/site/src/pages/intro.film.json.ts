import { introFilm } from '../lib/opening';

export function GET() {
  return new Response(JSON.stringify(introFilm(), null, 2));
}
