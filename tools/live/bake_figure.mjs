// Prints the sentence for one figure from a dataset file, for tools/build_live.py to bake into the page:
//   node tools/live/bake_figure.mjs gb-solar path/to/uk_national.json
import { readFile } from "node:fs/promises";
import { figureSentence, readFigure } from "../../functions/_lib/live-figure.js";

const [key, file] = process.argv.slice(2);
const reading = readFigure(key, JSON.parse(await readFile(file, "utf8")));
if (!reading) process.exit(1);
process.stdout.write(figureSentence(key, reading));
