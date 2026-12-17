import { bodyLines, resolve } from './posts.mjs';
import { normalizeName, partNumber } from './references.mjs';

const orderOf = post => post.frontmatter.series.order;
const seriesLine = /^\*\[(.+)\]\(\/([a-z0-9-]+)\/\) · Part (\d+) of (\d+)\*$/;
const footerPart = /^Part (\d{2}) — (.+)$/;
const report = (findings, post, line, rule, message) => findings.push({ file: post.file, line, level: 'error', rule: `nav/${rule}`, message });
const slugs = posts => posts.map(post => post.slug).join(', ') || 'none';

export function buildSeries({ title }, posts, root) {
    const members = posts.filter(post => post.frontmatter.series?.title === title);
    if (!members.length) throw new Error(`no posts with series title "${title}" under ${root}`);
    return {
        title,
        members,
        introductions: members.filter(post => orderOf(post) === 0),
        parts: members.filter(post => orderOf(post) >= 1).sort((a, b) => orderOf(a) - orderOf(b)),
    };
}

function checkStructure(series, findings) {
    const { title, members, introductions, parts } = series;
    const intro = introductions[0];
    if (introductions.length !== 1) {
        report(findings, members[0], 1, 'introduction',
            `series "${title}": expected exactly one introduction (series.order 0), found ${introductions.length}: ${slugs(introductions)}`);
    }
    const counts = new Map();
    for (const part of parts) {
        const order = orderOf(part);
        counts.set(order, (counts.get(order) ?? 0) + 1);
    }
    const missing = parts.map((_, i) => i + 1).filter(order => !counts.has(order));
    const repeated = [...counts.keys()].filter(order => counts.get(order) > 1);
    const invalid = missing.length || repeated.length || members.length !== introductions.length + parts.length;
    if (invalid) {
        report(findings, intro ?? members[0], 1, 'order',
            `series "${title}": parts must be numbered 1..${parts.length} without gaps or repeats; missing ${missing.join(', ') || 'none'}; repeated ${repeated.join(', ') || 'none'} (${slugs(members.filter(post => orderOf(post) !== 0))})`);
    }
    return introductions.length === 1 && !invalid;
}

function checkSeriesLine(post, intro, title, total, findings) {
    const matches = Array.from(bodyLines(post)).flatMap(({ text, line }) => {
        const match = seriesLine.exec(text);
        return match ? [{ match, line }] : [];
    });
    if (post === intro) {
        if (matches.length) report(findings, post, matches[0].line, 'series-line', 'the introduction must not carry a "Part … of …" series line');
        return;
    }
    const order = orderOf(post);
    const expected = partNumber(order);
    if (!matches.length) {
        report(findings, post, post.bodyStart + 1, 'series-line', `series line missing; expected "*[${title}](/${intro.slug}/) · Part ${expected} of ${total}*"`);
        return;
    }
    if (matches.length > 1) report(findings, post, matches[1].line, 'series-line', `expected exactly one series line, found ${matches.length}`);
    const { match: [, text, slug, number, count], line } = matches[0];
    if (text !== title || slug !== intro.slug) {
        report(findings, post, line, 'series-line', `series line links "${text}" → /${slug}/; expected "${title}" → /${intro.slug}/`);
    }
    if (number !== expected || count !== String(total)) {
        report(findings, post, line, 'series-line', `series line says "Part ${number} of ${count}", expected "Part ${expected} of ${total}" (series.order ${order}, ${total} parts)`);
    }
}

function footerLink(post, prefix, expectedPath, error) {
    const lines = Array.from(bodyLines(post)).filter(({ text }) => text.startsWith(prefix));
    if (!lines.length) {
        error(post.lines.length, `missing "${prefix}" line; expected a link to ${expectedPath}`);
        return;
    }
    if (lines.length > 1) error(lines[1].line, `expected exactly one "${prefix}" line, found ${lines.length}`);
    const { line } = lines[0];
    const link = post.links.find(link => link.line === line);
    if (!link) error(line, `missing link on "${prefix}" line; expected a link to ${expectedPath}`);
    return link;
}

function checkFooter(post, direction, target, { title, postsBySlug, findings }) {
    const error = (line, message) => report(findings, post, line, 'footer', message);
    const expectedPath = `/${target.slug}/`;
    const link = footerLink(post, `- ${direction}:`, expectedPath, error);
    if (!link) return;
    const { line, text, href } = link;
    const resolved = resolve(href, post, postsBySlug);
    const order = orderOf(target);
    const number = partNumber(order);
    if (resolved?.slug !== target.slug) {
        const actual = resolved ? `/${resolved.slug}/` : href;
        const expected = order === 0 ? 'the introduction' : `part ${number}`;
        error(line, `"${direction}:" links to ${actual}, expected ${expectedPath} (${expected})`);
        return;
    }
    if (order === 0) {
        if (text !== title) error(line, `"${direction}:" link text "${text}" must be the series title "${title}"`);
        return;
    }
    const match = footerPart.exec(text);
    if (match?.[1] === number) return { line, name: match[2] };
    error(line, `"${direction}:" link text "${text}" must be "Part ${number} — <name>" for ${expectedPath}`);
}

function checkFooters({ title, parts, introductions: [intro] }, postsBySlug, findings) {
    const context = { title, postsBySlug, findings };
    const footers = parts.map((post, i) => ({
        previous: checkFooter(post, 'Previous', parts[i - 1] ?? intro, context),
        next: checkFooter(post, 'Next', parts[i + 1] ?? intro, context),
    }));
    return new Map(parts.map((post, i) => {
        const next = footers[i - 1]?.next;
        const previous = footers[i + 1]?.previous;
        if (next && previous && normalizeName(next.name) !== normalizeName(previous.name)) {
            report(findings, parts[i + 1], previous.line, 'footer-name',
                `part ${partNumber(orderOf(post))} is named "${next.name}" in /${parts[i - 1].slug}/'s Next link but "${previous.name}" here`);
        }
        return [post.slug, [next?.name, previous?.name].filter(Boolean)];
    }));
}

function checkIntroductionList(intro, parts, postsBySlug, findings) {
    const lines = Array.from(bodyLines(intro));
    const start = lines.findIndex(({ text }) => text.trimEnd() === '## The series');
    const names = new Map();
    if (start < 0) {
        report(findings, intro, intro.bodyStart + 1, 'introduction-list', 'introduction has no "## The series" section listing the parts');
        return names;
    }
    const end = lines.findIndex(({ text }, i) => i > start && text.startsWith('## '));
    const items = lines.slice(start + 1, end < 0 ? lines.length : end).filter(({ text }) => /^\d+\.\s/.test(text));
    if (items.length !== parts.length) {
        report(findings, intro, lines[start].line, 'introduction-list', `"## The series" lists ${items.length} parts, expected ${parts.length}`);
    }
    items.forEach(({ line }, i) => {
        const link = intro.links.find(link => link.line === line);
        const resolved = link && resolve(link.href, intro, postsBySlug);
        const expected = parts[i];
        if (resolved && !names.has(resolved.slug)) names.set(resolved.slug, link.text);
        if (expected && resolved?.slug !== expected.slug) {
            const actual = resolved ? `/${resolved.slug}/` : link?.href ?? '<no link>';
            report(findings, intro, line, 'introduction-list',
                `"## The series" item ${i + 1} links to ${actual}, expected /${expected.slug}/ (part ${partNumber(orderOf(expected))})`);
        }
    });
    return names;
}

function checkDates(posts, total, findings) {
    let previous;
    for (const post of posts) {
        const raw = post.frontmatter.date ?? '';
        const date = Date.parse(raw);
        if (Number.isNaN(date)) {
            report(findings, post, post.dateLine, 'date', `date "${raw}" is missing or not a date`);
        } else if (previous && date <= previous.date) {
            report(findings, post, post.dateLine, 'date',
                `date ${raw} is not later than /${previous.slug}/'s date ${previous.raw}; dates must increase from the introduction through part ${total}`);
        }
        previous = { raw, date, slug: post.slug };
    }
}

export function checkNavigation(series, postsBySlug, findings) {
    const { title, parts, introductions: [intro] } = series;
    if (!checkStructure(series, findings)) return { listNames: new Map(), footerNames: new Map() };
    const ordered = [intro, ...parts];
    for (const post of ordered) checkSeriesLine(post, intro, title, parts.length, findings);
    const footerNames = checkFooters(series, postsBySlug, findings);
    const listNames = checkIntroductionList(intro, parts, postsBySlug, findings);
    checkDates(ordered, parts.length, findings);
    return { listNames, footerNames };
}
