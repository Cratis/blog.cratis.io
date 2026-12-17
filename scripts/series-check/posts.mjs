import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const frontmatterDelimiter = /^---[ \t]*$/;
const inlineLink = /(?<!!)\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)[^)]*\)/g;

function unquote(value) {
    if (value.startsWith('"')) return JSON.parse(value);
    if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replaceAll("''", "'");
    return value;
}

function fields(lines, pattern) {
    const result = new Map();
    lines.forEach((text, index) => {
        const match = pattern.exec(text);
        if (match) result.set(match[1], { value: match[2].trim(), index });
    });
    return result;
}

function valueOf(fields, key) {
    const field = fields.get(key);
    return field && unquote(field.value);
}

function parseSeries(lines, series) {
    if (!series || series.value) return undefined;
    const block = lines.slice(series.index + 1);
    const end = block.findIndex(line => /^\S/.test(line));
    const nested = fields(end < 0 ? block : block.slice(0, end), /^[ \t]+(title|order):[ \t]*(.*)$/);
    const order = valueOf(nested, 'order');
    return { title: valueOf(nested, 'title'), order: order ? Number(order) : NaN };
}

export function parsePost({ slug, file, text }) {
    const lines = text.split(/\r?\n/);
    const end = frontmatterDelimiter.test(lines[0]) ? lines.findIndex((line, i) => i > 0 && frontmatterDelimiter.test(line)) : -1;
    const header = end > 0 ? lines.slice(1, end) : [];
    const top = fields(header, /^(\w+):[ \t]*(.*)$/);
    const frontmatter = {
        title: valueOf(top, 'title'),
        seoTitle: valueOf(top, 'seoTitle'),
        date: valueOf(top, 'date'),
        draft: valueOf(top, 'draft') === 'true',
        series: parseSeries(header, top.get('series')),
    };
    return { slug, file, lines, frontmatter, bodyStart: end + 1, dateLine: (top.get('date')?.index ?? -1) + 2 };
}

function readEntry(root, slug, index) {
    const path = join(root, slug, index);
    try {
        return { slug, file: relative(process.cwd(), path), text: readFileSync(path, 'utf8') };
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
}

function* readEntries(root) {
    const directories = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory());
    directories.sort((a, b) => a.name.localeCompare(b.name));
    for (const { name: slug } of directories) {
        const entry = readEntry(root, slug, 'index.mdx') ?? readEntry(root, slug, 'index.md');
        if (entry) yield entry;
    }
}

export function readPosts(root = 'src/content/docs/blog') {
    const entries = Array.isArray(root) ? root : readEntries(root);
    return Array.from(entries, parsePost).filter(post => !post.frontmatter.draft);
}

function* bodyBlocks(post) {
    let lines = [];
    let fence;
    for (let i = post.bodyStart; i < post.lines.length; i++) {
        const text = post.lines[i];
        const marker = /^\s*(`{3,}|~{3,})(.*)$/.exec(text);
        if (!fence && marker) {
            yield { lines };
            lines = [];
            fence = { marker: marker[1], info: marker[2].trim().split(/\s+/, 1)[0] };
        } else if (fence && marker && marker[1].startsWith(fence.marker) && !marker[2].trim()) {
            yield { lines, info: fence.info };
            lines = [];
            fence = undefined;
        } else {
            lines.push({ text, line: i + 1 });
        }
    }
    yield { lines, info: fence?.info };
}

export function* bodyLines(post) {
    for (const { lines, info } of bodyBlocks(post)) {
        if (info === undefined) yield* lines;
    }
}

export function* codeBlocks(post) {
    for (const block of bodyBlocks(post)) {
        if (block.info !== undefined) yield block;
    }
}

export function headings(post) {
    const used = new Set();
    const results = [];
    for (const { text, line } of bodyLines(post)) {
        const heading = /^(#{2,6})\s+(.*?)\s*#*$/.exec(text);
        if (!heading) continue;
        const plain = heading[2].replaceAll('`', '').replace(inlineLink, '$1').replace(/<[^>]*>/g, '').replaceAll('*', '')
            .replace(/(?<![\p{L}\p{M}\p{N}_])_+(?=[\p{L}\p{M}\p{N}])|(?<=[\p{L}\p{M}\p{N}])_+(?![\p{L}\p{M}\p{N}_])/gu, '');
        const base = plain.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-');
        let slug = base;
        for (let suffix = 1; used.has(slug); suffix++) slug = `${base}-${suffix}`;
        used.add(slug);
        results.push({ slug, text: plain, line });
    }
    return results;
}

export function links(post) {
    return Array.from(bodyLines(post)).flatMap(({ text, line }) =>
        Array.from(text.matchAll(inlineLink), ([, label, href]) => ({ text: label, href, line })));
}

export function resolve(href, post, postsBySlug) {
    if (href.startsWith('#')) return { slug: post.slug, anchor: href.slice(1), samePage: true };
    const match = /^(?:https:\/\/blog\.cratis\.io)?\/(?:blog\/)?([^/?#]+)[^#]*(?:#(.*))?$/.exec(href);
    if (!match || !postsBySlug.has(match[1])) return undefined;
    return { slug: match[1], anchor: match[2] };
}
