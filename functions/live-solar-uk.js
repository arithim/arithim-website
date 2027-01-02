// Cloudflare Pages Function for /live-solar-uk only: the static page with today's figure written into it.
import { serveLiveFigure } from "./_lib/live-figure.js";

export const onRequest = (context) => serveLiveFigure(context, "gb-solar");
