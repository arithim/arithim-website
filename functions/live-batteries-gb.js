// Cloudflare Pages Function for /live-batteries-gb only: the static page with today's figure written into it.
import { serveLiveFigure } from "./_lib/live-figure.js";

export const onRequest = (context) => serveLiveFigure(context, "gb-batteries");
