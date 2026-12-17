import { resolve } from './posts.mjs';

export function checkAnchors(posts, postsBySlug, findings) {
    let examined = 0;
    for (const post of posts) {
        for (const { href, line } of post.links) {
            const resolved = resolve(href, post, postsBySlug);
            if (!resolved?.anchor) continue;
            examined++;
            const { slug, anchor, samePage } = resolved;
            const target = postsBySlug.get(slug);
            if (anchor === '_top' || target.headings.some(heading => heading.slug === anchor)) continue;
            const location = samePage ? 'on this page' : `in /${slug}/`;
            const closest = target.headings.find(heading => heading.slug.startsWith(anchor.slice(0, 10)));
            const message = `anchor #${anchor} does not match a heading ${location}${closest ? `; closest: #${closest.slug}` : ''}`;
            findings.push({ file: post.file, line, level: 'error', rule: 'anchor', message });
        }
    }
    return examined;
}
