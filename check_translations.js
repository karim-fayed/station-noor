
const fs = require('fs');
const content = fs.readFileSync('f:\\station-noor-new\\new\\web-craft-arabia-pro - Copy (3)\\src\\i18n\\translations.ts', 'utf8');

function checkDuplicates(obj, path = '') {
    const keys = new Set();
    const duplicates = [];

    // This is a naive parser for the translations object format
    const lines = obj.split('\n');
    let braceCount = 0;
    let currentKey = '';

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.endsWith('{')) {
            const keyMatch = line.match(/^([a-zA-Z0-9]+):\s*\{/);
            if (keyMatch) {
                const key = keyMatch[1];
                if (keys.has(key)) {
                    duplicates.push({ key, line: i + 1 });
                }
                keys.add(key);
            }
        }
    }
    return duplicates;
}

// Just search for duplicate property names in the file text
const lines = content.split('\n');
const seenProperties = {}; // propertyName -> [lineNumbers]

lines.forEach((line, index) => {
    const match = line.match(/^\s*([a-zA-Z0-9]+):\s*\{/);
    if (match) {
        const prop = match[1];
        if (!seenProperties[prop]) seenProperties[prop] = [];
        seenProperties[prop].push(index + 1);
    }
});

console.log('Detected Properties:');
Object.keys(seenProperties).forEach(prop => {
    if (seenProperties[prop].length > 1) {
        console.log(`DUPLICATE: ${prop} at lines ${seenProperties[prop].join(', ')}`);
    }
});

// Check brace matching
let openCount = 0;
let closeCount = 0;
for (let char of content) {
    if (char === '{') openCount++;
    if (char === '}') closeCount++;
}
console.log(`Brace Match: Open=${openCount}, Close=${closeCount}`);
