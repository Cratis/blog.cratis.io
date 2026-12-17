import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const repo = fileURLToPath(new URL('../', import.meta.url));
const targets = [
    ['reacting-to-facts', 'one-delivery-three-arrivals'],
    ['rules-that-hold-when-you-write', 'what-checked-means'],
];
const canvas = [0, 0, 3200, 2400];
const inset = 16;
const fontPath = 'src/assets/fonts/Inter.ttf';
const witness = '.NET, TypeScript, Elixir';
const modes = ['--measure', '--reconstruct-backgrounds', '--write', '--check'];
const sha256 = data => createHash('sha256').update(data).digest('hex');
const gitBlob = data => createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
const right = ([x, , width]) => x + width;
const bottom = ([, y, , height]) => y + height;
const contains = (outer, inner, inset = 0) => inner[0] >= outer[0] + inset && inner[1] >= outer[1] + inset
    && right(inner) <= right(outer) - inset && bottom(inner) <= bottom(outer) - inset;
const rect = value => Array.isArray(value) && value.length === 4 && value.every(Number.isSafeInteger)
    && value[0] >= 0 && value[1] >= 0 && value[2] > 0 && value[3] > 0;
const rgba = value => Array.isArray(value) && value.length === 4 && value.slice(0, 3).every(v => Number.isInteger(v) && v >= 0 && v <= 255)
    && value[3] === 255;
const hash = (value, length) => typeof value === 'string' && new RegExp(`^[0-9a-f]{${length}}$`).test(value);
const escapeMarkup = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const pixel = (data, x, y) => data.readUInt32BE((y * canvas[2] + x) * 4);
const color = value => [...Buffer.from(value.toString(16).padStart(8, '0'), 'hex')];

function validateInputs(master, stem) {
    const { font, original, background, alt } = master;
    assert.equal(master.schemaVersion, 1, 'Unsupported master schema');
    assert.deepEqual(master.canvas, { width: canvas[2], height: canvas[3] }, 'Unexpected canvas dimensions');
    assert(hash(original.commit, 40) && hash(original.blob, 40), 'Invalid original provenance');
    assert.equal(background.filename, `${stem}.background.png`);
    assert(hash(background.sha256, 64), 'Invalid background fingerprint');
    assert.equal(master.output, `${stem}.png`);
    assert.equal(alt.file, 'index.mdx');
    assert(typeof master.label === 'string' && /^[ -~]+$/.test(master.label) && master.label.trim() === master.label,
        'Label must be one printable ASCII line');
    assert(typeof alt.oldSubstring === 'string' && alt.oldSubstring && typeof alt.newSubstring === 'string'
        && alt.newSubstring.includes(master.label) && alt.oldSubstring !== alt.newSubstring, 'Invalid alt-text replacement');
    assert.equal(font.path, fontPath);
    assert.equal(font.family, 'Inter');
    assert.equal(font.weight, 'Bold');
    assert.equal(font.dpi, 72);
    assert(hash(font.blob, 40) && hash(font.witnessSha256, 64), 'Invalid font fingerprints');
}

function validateGeometry(master) {
    const { chipBounds, eraseBounds, labelBounds, oldGlyphBounds, measurementWindow, sideSample } = master;
    assert([measurementWindow, chipBounds, eraseBounds, oldGlyphBounds, labelBounds].every(rect), 'Invalid rectangle');
    assert(Number.isInteger(master.fontSize) && master.fontSize > 0 && master.fontSize <= chipBounds[3], 'Invalid font size');
    assert(contains(canvas, measurementWindow) && contains(measurementWindow, chipBounds, 1), 'Chip is outside its measurement window');
    assert(Number.isInteger(sideSample) && sideSample > chipBounds[0] && sideSample < right(chipBounds), 'Invalid fill scan column');
    assert(rgba(master.fill) && rgba(master.foreground), 'Invalid RGBA color');
    assert(contains(chipBounds, eraseBounds, 1) && contains(eraseBounds, oldGlyphBounds, 1), 'Erase mask must be inside the chip and cover old ink');
    assert(contains(chipBounds, labelBounds, inset), 'Label mask must be inset inside the chip');
    assert.deepEqual(master.placement, labelBounds.slice(0, 2), 'Placement must match label bounds');
    for (const axis of [0, 1]) {
        const centerOffset = labelBounds[axis] * 2 + labelBounds[axis + 2] - chipBounds[axis] * 2 - chipBounds[axis + 2];
        assert(Math.abs(centerOffset) <= 2, 'Label is not centered');
    }
}

function bounds([left, top, width, height], matches) {
    let l = left + width, t = top + height, r = left - 1, b = top - 1;
    for (let y = top; y < top + height; y++) for (let x = left; x < left + width; x++) {
        if (!matches(x, y)) continue;
        l = Math.min(l, x);
        t = Math.min(t, y);
        r = Math.max(r, x);
        b = Math.max(b, y);
    }
    assert(l <= r && t <= b, 'No matching pixels in scan');
    return [l, t, r - l + 1, b - t + 1];
}

function measureChip(data, { measurementWindow, sideSample }) {
    const backdrop = pixel(data, ...measurementWindow.slice(0, 2));
    const chipBounds = bounds(measurementWindow, (x, y) => pixel(data, x, y) !== backdrop);
    const [left, top, width, height] = chipBounds;
    const mid = top + Math.floor(height / 2);
    const fillSample = [sideSample, mid];
    const fill = pixel(data, ...fillSample);
    const isFill = (x, y) => pixel(data, x, y) === fill;
    const [, innerTop, , innerHeight] = bounds([sideSample, top, 1, height], isFill);
    const [innerLeft, , innerWidth] = bounds([left, mid, width, 1], isFill);
    const interior = [innerLeft, innerTop, innerWidth, innerHeight];
    const edges = interiorEdges(interior, sideSample, isFill);
    const inside = (x, y) => edges[y] && x >= edges[y][0] && x < right(edges[y]);
    const coreTop = edges.findIndex(row => row?.[2] === innerWidth);
    const coreBottom = edges.findLastIndex(row => row?.[2] === innerWidth) + 1;
    const cornerFreeBounds = [innerLeft, coreTop, innerWidth, coreBottom - coreTop];
    // A short chip can have descenders outside the full-width core without touching a corner.
    const oldGlyphBounds = bounds(interior, (x, y) => inside(x, y) && !isFill(x, y));
    const [il, it, iw, ih] = oldGlyphBounds;
    const eraseBounds = [il - 1, it - 1, iw + 2, ih + 2];
    for (let y = eraseBounds[1]; y < bottom(eraseBounds); y++) {
        assert(inside(eraseBounds[0] - 1, y) && inside(right(eraseBounds), y), 'Erase mask reaches the original border');
    }
    return { chipBounds, interior, cornerFreeBounds, oldGlyphBounds, eraseBounds, fillSample, fill: color(fill),
        ...sampleForeground(data, oldGlyphBounds) };
}

function interiorEdges([left, top, width, height], sideSample, isFill) {
    const edges = [];
    for (let y = top; y < top + height; y++) {
        assert(isFill(sideSample, y), 'Fill varies along the chip sample column');
        edges[y] = bounds([left, y, width, 1], isFill);
    }
    return edges;
}

function sampleForeground(data, [left, top, width, height]) {
    let foreground = 0, foregroundSample;
    for (let y = top; y < top + height; y++) for (let x = left; x < left + width; x++) {
        const value = pixel(data, x, y);
        if (value > foreground) {
            foreground = value;
            foregroundSample = [x, y];
        }
    }
    return { foregroundSample, foreground: color(foreground) };
}

function assertOutsideEqual(before, after, [left, top, width, height], subject) {
    assert.equal(before.length, after.length, `${subject}: pixel buffer length changed`);
    const stride = canvas[2] * 4;
    for (let y = 0; y < canvas[3]; y++) {
        const start = y * stride;
        const ranges = y >= top && y < top + height
            ? [[start, start + left * 4], [start + (left + width) * 4, start + stride]]
            : [[start, start + stride]];
        for (const [from, to] of ranges) {
            assert(before.subarray(from, to).equals(after.subarray(from, to)), `${subject}: pixels changed outside mask in row ${y}`);
        }
    }
}

const raw = (width = canvas[2], height = canvas[3]) => ({ width, height, channels: 4 });
const png = data => sharp(data, { raw: raw() }).png().toBuffer();

async function decodePng(input, description) {
    const image = sharp(input, { failOn: 'warning' });
    const { format, width, height } = await image.metadata();
    assert.equal(format, 'png', `${description}: expected a PNG`);
    assert.deepEqual([width, height], canvas.slice(2), `${description}: wrong canvas dimensions`);
    const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [canvas[2], canvas[3], 4], `${description}: wrong canvas dimensions`);
    return data;
}

async function raster(label, size, font, foreground) {
    const color = Buffer.from(foreground.slice(0, 3)).toString('hex');
    // No width or height option: Pango produces one natural-size line, never wraps to fit.
    return sharp({ text: {
        text: `<span foreground="#${color}">${escapeMarkup(label)}</span>`,
        font: `${font.family} ${font.weight} ${size}`, fontfile: font.file, dpi: font.dpi, rgba: true,
    } }).raw().toBuffer({ resolveWithObject: true });
}

async function verifyFont(root, font) {
    const file = join(root, font.path);
    assert.equal(gitBlob(await readFile(file)), font.blob, 'Bundled font fingerprint mismatch');
    const localFont = { ...font, file };
    const { data } = await raster(witness, 80, localFont, [246, 248, 255, 255]);
    assert.equal(sha256(data), font.witnessSha256, 'Bundled font witness changed (font fallback or rasterizer mismatch)');
    return localFont;
}

function assertInset(data, [left, top, width, height], margin, fill, subject) {
    // Check the radial padding around the rectangle against actual chip fill, not a square
    // approximation of the original rounded corners.
    const expected = Buffer.from(fill).readUInt32BE();
    for (let y = top - margin; y < top + height + margin; y++) {
        const dy = Math.max(0, top - y, y - top - height + 1);
        const dx = Math.floor(Math.sqrt(margin * margin - dy * dy));
        for (let x = left - dx; x < left + width + dx; x++) {
            assert.equal(pixel(data, x, y), expected, `${subject}: mask or inset reaches non-fill pixels at ${x},${y}`);
        }
    }
}

async function render(root, directory, master) {
    const input = await readFile(join(directory, master.background.filename));
    assert.equal(sha256(input), master.background.sha256, 'Background SHA-256 mismatch');
    const background = await decodePng(input, 'Background');
    assertInset(background, master.eraseBounds, 1, master.fill, 'Erase');
    assertInset(background, master.labelBounds, inset, master.fill, 'Label');
    const font = await verifyFont(root, master.font);
    const { data, info } = await raster(master.label, master.fontSize, font, master.foreground);
    assert.equal(info.channels, 4, 'Label does not have RGBA pixels');
    const [inkLeft, inkTop, width, height] = bounds([0, 0, info.width, info.height], (x, y) => data[(y * info.width + x) * 4 + 3] > 0);
    assert.deepEqual([width, height], master.labelBounds.slice(2), 'Label overflow or different glyph bounds');
    assert(height >= Math.ceil(master.oldGlyphBounds[3] * 0.7), 'Label too small relative to the original');
    const layer = await sharp(data, { raw: raw(info.width, info.height) })
        .extract({ left: inkLeft, top: inkTop, width, height }).raw().toBuffer();
    const [left, top] = master.placement;
    const output = await sharp(background, { raw: raw() })
        .composite([{ input: layer, raw: raw(width, height), left, top }]).raw().toBuffer();
    assertOutsideEqual(background, output, master.labelBounds, 'Rendered image');
    return { background, output };
}

async function checkAlt(directory, master) {
    const text = await readFile(join(directory, master.alt.file), 'utf8');
    const suffix = `](./${master.output})`;
    const alts = text.split('\n').filter(line => line.startsWith('![') && line.includes(suffix))
        .map(line => line.slice(2, line.indexOf(suffix)));
    assert.equal(alts.length, 1, 'Expected exactly one image alt text for this output');
    assert.equal(alts[0].split(master.alt.newSubstring).length, 2, 'Image alt text does not have the updated label exactly once');
    assert(!alts[0].includes(master.alt.oldSubstring), 'Image alt text contains the stale label');
}

async function historical(root, directory, master) {
    const gitPath = relative(root, join(directory, master.output));
    const originalRef = `${master.original.commit}:${gitPath}`;
    const git = (...args) => execFileSync('git', args, { cwd: root });
    assert.equal(git('rev-parse', originalRef).toString().trim(), master.original.blob, 'Original commit/blob mismatch');
    const bytes = git('cat-file', 'blob', master.original.blob);
    assert.equal(gitBlob(bytes), master.original.blob, 'Authenticated original blob mismatch');
    return decodePng(bytes, 'Original');
}

async function reconstruct(directory, master, original) {
    const background = Buffer.from(original);
    const [left, top, width, height] = master.eraseBounds;
    const fill = Buffer.from(master.fill);
    for (let y = top; y < top + height; y++) {
        const start = (y * canvas[2] + left) * 4;
        background.fill(fill, start, start + width * 4);
    }
    assertOutsideEqual(original, background, master.eraseBounds, 'Reconstructed background');
    assertInset(background, master.eraseBounds, 1, master.fill, 'Reconstructed erase');
    assertInset(background, master.labelBounds, inset, master.fill, 'Reconstructed label');
    const encoded = await png(background);
    assert((await decodePng(encoded, 'Reconstructed background')).equals(background), 'Background encoding changed pixels');
    assert.equal(sha256(encoded), master.background.sha256, 'Reconstruction differs from calibrated background hash');
    const file = join(directory, master.background.filename);
    const existing = await lstat(file).catch(error => {
        if (error.code !== 'ENOENT') throw error;
    });
    assert(!existing, 'Refusing to overwrite an existing background');
    return { file, encoded, flag: 'wx' };
}

async function fromHistory(mode, { root, directory, master, stem }) {
    const original = await historical(root, directory, master);
    const measured = measureChip(original, master);
    for (const field of ['chipBounds', 'eraseBounds', 'oldGlyphBounds', 'fill', 'foreground']) {
        assert.deepEqual(measured[field], master[field], `Historical measurement disagrees with ${field}`);
    }
    if (mode === '--reconstruct-backgrounds') return reconstruct(directory, master, original);
    console.log(JSON.stringify({ stem, ...measured }));
}

async function fromLayers(mode, { root, directory, master }) {
    if (mode === '--check') await checkAlt(directory, master);
    const { background, output } = await render(root, directory, master);
    const file = join(directory, master.output);
    if (mode === '--check') {
        const tracked = await decodePng(await readFile(file), 'Tracked image');
        assertOutsideEqual(background, tracked, master.labelBounds, 'Tracked image');
        assert(tracked.equals(output), 'Tracked image differs from regenerated label');
        return;
    }
    const encoded = await png(output);
    assert((await decodePng(encoded, 'Rendered image')).equals(output), 'Output encoding changed pixels');
    return { file, encoded, flag: 'w' };
}

async function processDiagram(root, mode, [slug, stem]) {
    const directory = join(root, 'src/content/docs/blog', slug);
    try {
        const master = JSON.parse(await readFile(join(directory, `${stem}.diagram.json`), 'utf8'));
        validateInputs(master, stem);
        validateGeometry(master);
        const action = mode === '--measure' || mode === '--reconstruct-backgrounds' ? fromHistory : fromLayers;
        return await action(mode, { root, directory, master, stem });
    } catch (error) {
        throw new Error(`${stem}: ${error.message}`, { cause: error });
    }
}

async function run(mode) {
    assert(modes.includes(mode), `Usage: node scripts/render-client-diagrams.mjs ${modes.join('|')}`);
    const writes = [];
    for (const target of targets) {
        const result = await processDiagram(repo, mode, target);
        if (result) writes.push(result);
    }
    for (const { file, encoded, flag } of writes) await writeFile(file, encoded, { flag });
    console.log(`${mode}: ${targets.length} client diagrams`);
}

try {
    assert.equal(process.argv.length, 3, `Usage: node scripts/render-client-diagrams.mjs ${modes.join('|')}`);
    await run(process.argv[2]);
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
