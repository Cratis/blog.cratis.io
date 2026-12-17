import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';

const run = promisify(execFile);
const renderer = 'scripts/render-client-diagrams.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const posts = 'src/content/docs/blog';
const firstDir = `${posts}/reacting-to-facts`;
const firstStem = 'one-delivery-three-arrivals';
const firstMaster = `${firstDir}/${firstStem}.diagram.json`;
const original = JSON.parse(await readFile(join(repo, firstMaster), 'utf8'));

async function copyInputs(t) {
    const scratch = join(repo, '.ai-work');
    await mkdir(scratch, { recursive: true });
    const root = await mkdtemp(join(scratch, 'client-diagrams-test-'));
    t.after(() => rm(root, { recursive: true }));
    const files = [firstMaster, `${firstDir}/${original.background.filename}`, `${firstDir}/${original.output}`,
        `${firstDir}/${original.alt.file}`, original.font.path, renderer];
    for (const file of files) {
        const destination = join(root, file);
        await mkdir(dirname(destination), { recursive: true });
        await copyFile(join(repo, file), destination);
    }
    return root;
}

async function alterMaster(root, change) {
    const patched = structuredClone(original);
    change(patched);
    await writeFile(join(root, firstMaster), JSON.stringify(patched));
}

test('both sources name the clients documented for their capability', async () => {
    const secondMaster = `${posts}/rules-that-hold-when-you-write/what-checked-means.diagram.json`;
    const second = JSON.parse(await readFile(join(repo, secondMaster), 'utf8'));
    assert.equal(original.label, '.NET, TypeScript, Elixir');
    assert.equal(second.label, '.NET, JVM, TypeScript, Elixir');
});

const defects = [
    ['stale alt label', async root => {
        const path = join(root, firstDir, original.alt.file);
        const text = await readFile(path, 'utf8');
        const stale = text.replace(original.alt.newSubstring, original.alt.oldSubstring);
        assert.notEqual(stale, text);
        await writeFile(path, stale);
    }, /alt text does not have the updated label/],
    ['background hash drift', async root => {
        const path = join(root, firstDir, original.background.filename);
        await writeFile(path, Buffer.concat([await readFile(path), Buffer.from([0])]));
    }, /Background SHA-256 mismatch/],
    ['wrong background dimensions with a matching hash', async root => {
        const path = join(root, firstDir, original.background.filename);
        const wrongSize = await sharp(await readFile(path)).extract({ left: 0, top: 0, width: 3199, height: 2400 }).png().toBuffer();
        await writeFile(path, wrongSize);
        await alterMaster(root, master => { master.background.sha256 = createHash('sha256').update(wrongSize).digest('hex'); });
    }, /Background: wrong canvas dimensions/],
    ['font size that overflows the fixed placement', root => alterMaster(root, master => { master.fontSize += 10; }),
        /Label overflow or different glyph bounds/],
    ['an altered output pixel outside the label', async root => {
        const path = join(root, firstDir, original.output);
        const { data, info: { width, height, channels } } = await sharp(await readFile(path)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        data[0] ^= 1;
        await writeFile(path, await sharp(data, { raw: { width, height, channels } }).png().toBuffer());
    }, /Tracked image: pixels changed outside mask/],
];

for (const [description, plant, expected] of defects) {
    test(`--check rejects ${description}`, async t => {
        const root = await copyInputs(t);
        await plant(root);
        // A fresh CLI process gives each fixture its own Pango font cache.
        await assert.rejects(run(process.execPath, [join(root, renderer), '--check']), { code: 1, stderr: expected });
    });
}
