const fs = require('fs');
const html = fs.readFileSync('dist/index.html', 'utf8');

const text = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
  .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const words = text.split(' ').length;
const h1s = (html.match(/<h1[^>]*>[\s\S]*?<\/h1>/gi) || []).length;
const h2s = (html.match(/<h2[^>]*>[\s\S]*?<\/h2>/gi) || []).length;
const h3s = (html.match(/<h3[^>]*>[\s\S]*?<\/h3>/gi) || []).length;
const internalLinks = (html.match(/href="\/[^"]*"/gi) || []).length;
const externalLinks = (html.match(/href="https?:\/\/[^"]*"/gi) || []).length;

console.log('=== Homepage SEO Audit Result ===');
console.log('Word Count:     ', words, '(Target >= 250 words) ->', words >= 250 ? '✅ PASS' : '❌ FAIL');
console.log('H1 Headings:    ', h1s, '(Target == 1)         ->', h1s === 1 ? '✅ PASS' : '❌ FAIL');
console.log('H2 Headings:    ', h2s, '(Target >= 2)         ->', h2s >= 2 ? '✅ PASS' : '❌ FAIL');
console.log('H3 Headings:    ', h3s, '(Target >= 3)         ->', h3s >= 3 ? '✅ PASS' : '❌ FAIL');
console.log('Internal Links: ', internalLinks, '(Target >= 15)        ->', internalLinks >= 15 ? '✅ PASS' : '❌ FAIL');
console.log('External Links: ', externalLinks, '(Target >= 1)         ->', externalLinks >= 1 ? '✅ PASS' : '❌ FAIL');
