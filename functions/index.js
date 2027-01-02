// Cloudflare Pages Function for / only: the static page with today's figure written into it.
import { serveLiveFigure } from "./_lib/live-figure.js";

export const onRequest = (context) => serveLiveFigure(context, "gb-batteries");
