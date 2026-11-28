// Guide HTML → Markdown public. Arguments : entrée.html sortie.md "note d'en-tête".
const fs = require('fs');
const { parseHTML } = require('linkedom');
const TurndownService = require('turndown');
const { gfm } = require('turndown-plugin-gfm');

const [, , input, output, note] = process.argv;
const { document } = parseHTML(fs.readFileSync(input, 'utf8'));
const main = document.querySelector('main');
const meta = [...main.querySelectorAll('.meta .chip')].map((c) => c.textContent.trim()).join(' · ');
const title = main.querySelector('h1').textContent.trim();
const lead = main.querySelector('.lead');
main.querySelector('.meta')?.remove();
main.querySelector('h1')?.remove();
lead?.remove();

const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-', emDelimiter: '*' });
td.use(gfm);
td.addRule('br-cell', {
  filter: (n) => n.nodeName === 'BR' && n.closest('td'),
  replacement: () => '   ',
});
// Encadrés → alertes GitHub.
td.addRule('note', {
  filter: (n) => n.nodeName === 'DIV' && n.classList.contains('note'),
  replacement: (content, n) => {
    const kind = n.classList.contains('danger') ? 'CAUTION' : n.classList.contains('warn') ? 'WARNING' : 'NOTE';
    const head = n.firstElementChild && n.firstElementChild.nodeName === 'B' && n.firstChild === n.firstElementChild ? n.firstElementChild : null;
    let text = content.trim();
    if (head) {
      const bold = `**${head.textContent.trim()}**`;
      if (text.startsWith(bold)) text = `${bold} — ${text.slice(bold.length).trim()}`;
    }
    return `\n\n> [!${kind}]\n${text.split('\n').map((l) => `> ${l}`.trimEnd()).join('\n')}\n\n`;
  },
});
// Ancres gardées : sections et titres avec id.
td.addRule('section', {
  filter: (n) => n.nodeName === 'SECTION' && n.id,
  replacement: (content, n) => `\n\n<a id="${n.id}"></a>\n\n${content.trim()}\n\n`,
});
td.addRule('heading-id', {
  filter: (n) => /^H[2-6]$/.test(n.nodeName) && n.id,
  replacement: (content, n) => `\n\n<a id="${n.id}"></a>\n\n${'#'.repeat(Number(n.nodeName[1]))} ${content.trim()}\n\n`,
});
td.addRule('pre', {
  filter: (n) => n.nodeName === 'PRE',
  replacement: (_c, n) => `\n\n\`\`\`\n${n.textContent.replace(/\n+$/, '')}\n\`\`\`\n\n`,
});

const body = td.turndown(main.innerHTML).replace(/\n{3,}/g, '\n\n').trim();
const leadText = lead ? td.turndown(lead.innerHTML).trim() : '';
fs.writeFileSync(output, `# ${title}\n\n*${meta}*\n\n> ${note}\n\n${leadText}\n\n${body}\n`);
