import { parseArgs } from 'node:util';
import { checkAnchors } from './series-check/anchors.mjs';
import { checkDomainValues } from './series-check/domain-values.mjs';
import { buildSeries, checkNavigation } from './series-check/navigation.mjs';
import { headings, links, readPosts } from './series-check/posts.mjs';
import { checkNames, checkPartNumbers } from './series-check/references.mjs';
import { runSelfTest } from './series-check/self-test.mjs';
import { checkTabs } from './series-check/tabs.mjs';

export const SERIES = [{ title: 'Cratis: from script to stage, and the long run' }];

function checkSeries(posts, root) {
    const indexed = posts.map(post => ({ ...post, links: links(post), headings: headings(post) }));
    const postsBySlug = new Map(indexed.map(post => [post.slug, post]));
    const series = SERIES.map(configuration => buildSeries(configuration, indexed, root));
    const members = series.flatMap(series => series.members);
    const findings = [];
    checkPartNumbers(indexed, postsBySlug, findings);
    for (const set of series) {
        const aliases = checkNavigation(set, postsBySlug, findings);
        checkNames(set, aliases, postsBySlug, findings);
    }
    const anchorCount = checkAnchors(members, postsBySlug, findings);
    const tabCount = checkTabs(members, findings);
    checkDomainValues(members, findings);
    const linkCount = indexed.reduce((total, post) => total + post.links.length, 0);
    return { findings, postCount: members.length, linkCount, anchorCount, tabCount };
}

function printResult({ findings, postCount, linkCount, anchorCount, tabCount }) {
    findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    for (const { file, line, level, message, rule } of findings) {
        console.log(`${file}:${line}: ${level}: ${message} [${rule}]`);
        if (process.env.GITHUB_ACTIONS === 'true') console.log(`::${level} file=${file},line=${line}::${message}`);
    }
    const errors = findings.filter(({ level }) => level === 'error').length;
    const warnings = findings.length - errors;
    console.log(`series check: ${postCount} series posts, ${linkCount} links, ${anchorCount} anchors, ${tabCount} tab groups examined; ${errors} errors, ${warnings} warnings`);
    return errors ? 1 : 0;
}

function main() {
    try {
        const { values } = parseArgs({ options: { root: { type: 'string', default: 'src/content/docs/blog' }, 'self-test': { type: 'boolean' } } });
        if (values['self-test']) return runSelfTest(SERIES[0].title, posts => checkSeries(posts, '<self-test>').findings);
        return printResult(checkSeries(readPosts(values.root), values.root));
    } catch (error) {
        console.error(`could not run: ${error.message}`);
        return 2;
    }
}

process.exitCode = main();
