import { codeBlocks } from './posts.mjs';

const csharp = new Set(['csharp', 'cs', 'c#']);
const primitives = new Set(['string', 'Guid', 'int', 'long', 'decimal', 'double', 'float', 'bool', 'DateTime', 'DateTimeOffset']);

function* records(post) {
    for (const { lines, info } of codeBlocks(post)) {
        if (!csharp.has(info) || !lines.length) continue;
        // Keep line breaks when removing attributes so diagnostics point to the source.
        const code = lines.map(({ text }) => text).join('\n').replace(/\[[^\]]*\]/g, attribute => attribute.replace(/[^\n]/g, ' '));
        for (const match of code.matchAll(/\brecord\s+(\w+)\s*\(([^)]*)\)(\s*:\s*(?:ConceptAs|EventSourceId)\s*<)?/g)) {
            const [, name, parameters, concept] = match;
            const line = lines[0].line + code.slice(0, match.index).split('\n').length - 1;
            yield { file: post.file, line, name, parameters, concept: Boolean(concept) };
        }
    }
}

export function checkDomainValues(posts, findings) {
    const declarations = posts.flatMap(post => [...records(post)]);
    const concepts = [...new Set(declarations.filter(record => record.concept).map(record => record.name))];
    for (const { file, line, name, parameters, concept } of declarations) {
        if (concept) continue;
        for (const parameter of parameters.split(',')) {
            const match = /^\s*(\w+)\s+(\w+)\s*(?:=[\s\S]*)?$/.exec(parameter);
            if (!match) continue;
            const [, primitive, member] = match;
            if (!primitives.has(primitive)) continue;
            const example = concepts.find(concept => concept === member || (member.length >= 4 && concept.endsWith(member)));
            if (!example && !member.endsWith('Id')) continue;
            const message = `${name}(${primitive} ${member}) uses a primitive for a domain value; the series models these as concepts (e.g. ${example ?? 'AuthorId'})`;
            findings.push({ file, line, level: 'warning', rule: 'domain-value', message });
        }
    }
}
