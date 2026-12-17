import { resolve } from './posts.mjs';

export const partNumber = order => String(order).padStart(2, '0');

export function normalizeName(name) {
    return name.trim().replace(/^[*_]+|[*_]+$/g, '').replaceAll('`', '').replaceAll('’', "'")
        .replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').toLowerCase();
}

export function checkPartNumbers(posts, postsBySlug, findings) {
    for (const post of posts) {
        for (const { text, href, line } of post.links) {
            const target = resolve(href, post, postsBySlug);
            const series = postsBySlug.get(target?.slug)?.frontmatter.series;
            const match = series && /\bpart\s+0*(\d+)\b/i.exec(text);
            if (!match || Number(match[1]) === series.order) continue;
            const expected = series.order === 0 ? 'the introduction' : `part ${partNumber(series.order)}`;
            const message = `link text "${text}" says part ${Number(match[1])}, but /${target.slug}/ is ${expected} of "${series.title}"`;
            findings.push({ file: post.file, line, level: 'error', rule: 'ref/part-number', message });
        }
    }
}

function knownNames(target, anchor, listNames, footerNames) {
    const { title, seoTitle, series } = target.frontmatter;
    const displayTitle = title?.replace(/\s·\s[^·]*$/, '');
    const shortTitle = name => name?.split(': ', 1)[0];
    const names = [
        displayTitle,
        seoTitle,
        shortTitle(displayTitle),
        shortTitle(seoTitle),
        series.order === 0 ? series.title : undefined,
        listNames.get(target.slug),
        ...(footerNames.get(target.slug) ?? []),
        target.headings.find(heading => heading.slug === anchor)?.text,
    ];
    const distinct = new Map();
    for (const name of names) {
        if (name && !distinct.has(normalizeName(name))) distinct.set(normalizeName(name), name);
    }
    return distinct;
}

export function checkNames(series, { listNames, footerNames }, postsBySlug, findings) {
    for (const post of series.members) {
        for (const { text, href, line } of post.links) {
            if (!/^\*[^*].*\*$|^_.*_$/.test(text) || /^- (?:Previous|Next):/.test(post.lines[line - 1])) continue;
            const resolved = resolve(href, post, postsBySlug);
            const target = postsBySlug.get(resolved?.slug);
            if (target?.frontmatter.series?.title !== series.title) continue;
            const names = knownNames(target, resolved.anchor, listNames, footerNames);
            if (names.has(normalizeName(text))) continue;
            const message = `link text "${text}" does not name /${target.slug}/; known names: ${[...names.values()].map(name => `"${name}"`).join(', ')}`;
            findings.push({ file: post.file, line, level: 'error', rule: 'ref/name', message });
        }
    }
}
