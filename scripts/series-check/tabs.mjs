import { bodyLines } from './posts.mjs';

const languages = ['C#', 'Kotlin', 'Java', 'TypeScript', 'Elixir'];
const expected = languages.join(', ');
const report = (findings, post, { line }, rule, message) => findings.push({ file: post.file, line, level: 'error', rule: `tabs/${rule}`, message });

function* tabTags(post) {
    const lines = Array.from(bodyLines(post));
    const body = lines.map(({ text }) => text).join('\n');
    let index = 0;
    let offset = 0;
    for (const tag of body.matchAll(/<(Tabs|TabItem|\/Tabs)(?=[\s/>])((?:"[^"]*"|[^">])*)>/g)) {
        while (tag.index >= offset + lines[index].text.length + 1) {
            offset += lines[index].text.length + 1;
            index++;
        }
        yield { type: tag[1], attributes: tag[2], line: lines[index].line };
    }
}

function checkLabels(post, group, findings) {
    const { labels, synced } = group;
    if (!synced && labels.some(label => languages.includes(label))) {
        report(findings, post, group, 'sync', 'tab group with language labels must use <Tabs syncKey="language"> so it switches with the others');
    } else if (synced && (labels.length !== languages.length || labels.some((label, i) => label !== languages[i]))) {
        const actual = labels.map(label => label ?? '(unlabelled)').join(', ') || 'none';
        report(findings, post, group, 'language', `language tab group has labels ${actual}; expected ${expected} in that order`);
    }
}

export function checkTabs(posts, findings) {
    let examined = 0;
    for (const post of posts) {
        let group;
        for (const { type, attributes, line } of tabTags(post)) {
            if (type === 'Tabs') {
                if (group) report(findings, post, group, 'unclosed', `<Tabs> opened here is not closed before line ${line}`);
                group = { line, synced: /\ssyncKey\s*=\s*"language"(?=\s|\/|$)/.test(attributes), labels: [] };
                examined++;
            } else if (group && type === 'TabItem') {
                group.labels.push(/\slabel\s*=\s*"([^"]*)"/.exec(attributes)?.[1]);
            } else if (group && type === '/Tabs') {
                checkLabels(post, group, findings);
                group = undefined;
            }
        }
        if (group) report(findings, post, group, 'unclosed', '<Tabs> opened here is not closed before EOF');
    }
    return examined;
}
