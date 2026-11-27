const fs = require('fs');

const markdownPath = './src/lib/content';
const readmePath = './README.md';

function buildReadme(dir) {
  const fileList = fs.readdirSync(dir).sort();

  const sections = fileList.map((file) => {
    const content = fs.readFileSync(`${dir}/${file}`, 'utf8');

    return content
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/(^[\n]*|[\n]*$)/g, '');
  });

  return sections.join('\n\n---\n\n') + '\n';
}

const generated = buildReadme(markdownPath);

if (process.argv.includes('--check')) {
  const current = fs.existsSync(readmePath)
    ? fs.readFileSync(readmePath, 'utf8')
    : '';

  if (current !== generated) {
    console.error(
      'README.md is out of date. Run `pnpm run build-readme` to regenerate it.'
    );
    process.exit(1);
  }
} else {
  fs.writeFileSync(readmePath, generated);
}
