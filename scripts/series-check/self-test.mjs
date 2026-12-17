import { readPosts } from './posts.mjs';

const languages = ['C#', 'Kotlin', 'Java', 'TypeScript', 'Elixir'];
const intro = 'intro';
const parts = [
    { slug: 'part-one', name: 'Part one title' },
    { slug: 'part-two', name: 'Part two title' },
    { slug: 'part-three', name: 'Part three title' },
];

function cleanCorpus(seriesTitle) {
    const post = (slug, title, order, body) => ({
        slug,
        file: `${slug}/index.mdx`,
        text: `---\ntitle: ${JSON.stringify(`${title} · Script to stage`)}\nseries:\n  title: ${JSON.stringify(seriesTitle)}\n  order: ${order}\ndate: 2026-01-0${order + 1}\n---\n${body}\n`,
    });
    const introLink = `[${seriesTitle}](/${intro}/)`;
    const partLink = (part, order) => part ? `[Part 0${order} — ${part.name}](/${part.slug}/)` : introLink;
    const list = parts.map(({ slug, name }, i) => `${i + 1}. [${name}](/${slug}/)`).join('\n');
    const tabs = ['<Tabs syncKey="language">', ...languages.map(label => `<TabItem label="${label}">Example</TabItem>`), '</Tabs>'].join('\n');
    return [
        post(intro, 'Introduction', 0, `## The series\n\n${list}\n\n## Start here`),
        ...parts.map(({ slug, name }, i) => {
            const extra = i === 0 ? `\n[Same page](#x) · [Duplicate](#x-1) · [Cross-page](/blog/${intro}/#start-here)\n\n## X\n\n## X\n\n${tabs}\n` : '';
            return post(slug, name, i + 1, `*${introLink} · Part 0${i + 1} of ${parts.length}*\n${extra}\n- Previous: ${partLink(parts[i - 1], i)}\n- Next: ${partLink(parts[i + 1], i + 2)}`);
        }),
    ];
}

function plantedCases() {
    const replace = (from, to) => text => text.replace(from, to);
    const append = extra => text => `${text}\n${extra}\n`;
    return [
        ['missing introduction', intro, replace('  order: 0', '  order: 4'), 'nav/introduction', 'found 0'],
        ['gap and repeat in orders', 'part-three', replace('  order: 3', '  order: 2'), 'nav/order', 'missing 3; repeated 2'],
        ['Next skips a part', 'part-one', replace('Part 02 — Part two title](/part-two/)', 'Part 03 — Part three title](/part-three/)'), 'nav/footer', 'expected /part-two/'],
        ['series line number', 'part-one', replace('Part 01 of 3', 'Part 02 of 3'), 'nav/series-line', 'says "Part 02 of 3"'],
        ['series line total', 'part-one', replace('Part 01 of 3', 'Part 01 of 4'), 'nav/series-line', 'says "Part 01 of 4"'],
        ['non-increasing date', 'part-two', replace('2026-01-03', '2026-01-02'), 'nav/date', 'is not later than'],
        ['footer names disagree', 'part-three', replace('Part 02 — Part two title', 'Part 02 — Different name'), 'nav/footer-name', 'but "Different name" here'],
        ['introduction list out of order', intro, replace('1. [Part one title](/part-one/)', '1. [Part three title](/part-three/)'), 'nav/introduction-list', 'item 1 links to /part-three/'],
        ['wrong reference part number', 'part-one', append('[Part 3](/part-two/)'), 'ref/part-number', 'is part 02'],
        ['wrong italic reference name', 'part-one', append('[*Wrong name*](/part-two/)'), 'ref/name', 'does not name /part-two/'],
        ['broken same-page anchor', 'part-one', replace('(#x)', '(#missing)'), 'anchor', 'on this page'],
        ['broken cross-page anchor', 'part-one', replace('#start-here', '#missing'), 'anchor', 'in /intro/'],
        ['tabs out of order', 'part-one', replace('<TabItem label="Kotlin">Example</TabItem>\n<TabItem label="Java">Example</TabItem>', '<TabItem label="Java">Example</TabItem>\n<TabItem label="Kotlin">Example</TabItem>'), 'tabs/language', 'has labels C#, Java, Kotlin'],
        ['tab missing', 'part-one', replace('<TabItem label="Java">Example</TabItem>\n', ''), 'tabs/language', 'has labels C#, Kotlin, TypeScript, Elixir'],
        ['tab group without syncKey', 'part-one', replace(' syncKey="language"', ''), 'tabs/sync', 'must use <Tabs syncKey="language">'],
        ['unclosed tabs', 'part-one', replace('</Tabs>', ''), 'tabs/unclosed', 'not closed before EOF'],
        ['primitive domain value', 'part-one', append('```csharp\nrecord AuthorName(string Value) : ConceptAs<string>(Value);\nrecord AuthorRegistered(string Name);\n```'), 'domain-value', 'AuthorRegistered(string Name) uses a primitive', 'warning'],
    ];
}

function failed(name, rule, substring, findings) {
    const actual = findings.map(({ rule, message }) => `[${rule}] ${message}`).join('; ') || 'none';
    console.error(`self-test failed: ${name}: expected ${rule} containing "${substring}", got: ${actual}`);
    return 1;
}

export function runSelfTest(title, check) {
    const corpus = cleanCorpus(title);
    const clean = check(readPosts(corpus));
    if (clean.length) return failed('clean corpus', 'no findings', '', clean);
    const cases = plantedCases();
    for (const [name, slug, mutate, rule, substring, level = 'error'] of cases) {
        const entries = corpus.map(entry => entry.slug === slug ? { ...entry, text: mutate(entry.text) } : entry);
        const findings = check(readPosts(entries));
        if (!findings.some(finding => finding.rule === rule && finding.level === level && finding.message.includes(substring))) {
            return failed(name, rule, substring, findings);
        }
        if (level === 'warning' && findings.some(finding => finding.level === 'error')) {
            return failed(name, 'only a domain-value warning', substring, findings);
        }
    }
    console.log(`self-test cases: ${cases.map(([name]) => name).join('; ')}`);
    console.log(`self-test: ${cases.length}/${cases.length} planted violations detected`);
    return 0;
}
