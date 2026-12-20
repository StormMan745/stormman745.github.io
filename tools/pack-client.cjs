// Native clients share the PWA entry points. Never package the whole repository.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

module.exports = function packClient(platform, esbuild) {
    if (!['mobile', 'desktop'].includes(platform)) throw Error('Unsupported client');
    const project = path.join(root, platform);
    const bridge = platform === 'mobile' ? 'native' : 'desktop';
    const output = path.join(project, 'www');
    const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const files = JSON.parse(worker.match(/const SHELL_FILES = (\[[\s\S]*?\]);/)[1]);
    const pages = files.filter(key => !key.startsWith('/assets/')).map(key => key.slice(1).split('?')[0]);
    if (!pages.includes('index.html') || pages.some(file => !/^[\w.-]+\.(?:js|css|html|webmanifest)$/.test(file))) {
        throw Error('Unexpected public entry point');
    }
    // Replace only the generated www directory and refuse redirected paths.
    if (fs.lstatSync(project).isSymbolicLink() || fs.lstatSync(output, {throwIfNoEntry:false})?.isSymbolicLink()) {
        throw Error('Unexpected output link');
    }
    fs.rmSync(output, { recursive: true, force: true });
    fs.mkdirSync(output);
    for (const name of pages) fs.copyFileSync(path.join(root, name), path.join(output, name));
    fs.cpSync(path.join(root, 'assets'), path.join(output, 'assets'), {
        recursive: true,
        filter(source) {
            const stat = fs.lstatSync(source);
            if (stat.isSymbolicLink()) throw Error('Unexpected link in assets');
            return stat.isDirectory() || /^(?:LICENSE|OFL)|\.(?:js|css|woff2|webp|svg|jpe?g|png|bcmap|pfb|ttf|wasm|traineddata\.gz)$/i.test(path.basename(source));
        }
    });
    fs.copyFileSync(path.join(project, 'src', bridge + '.css'), path.join(output, bridge + '.css'));
    const options = { bundle:true, format:'iife', target:'es2022', legalComments:'inline' };
    esbuild.buildSync({...options, entryPoints:[path.join(project, 'src', bridge + '.js')], outfile:path.join(output, bridge + '.js')});
    esbuild.buildSync({...options, globalName:'supabase', outfile:path.join(output, 'supabase.js'),
        stdin:{contents:"export { createClient } from '@supabase/supabase-js';", resolveDir:project}});
    const entry = path.join(output, 'index.html');
    const html = fs.readFileSync(entry,'utf8')
        .replace(/<script src="install\.js[^"]*"><\/script>/, `<script src="${bridge}.js"></script>\n$&`)
        .replace(/<script src="assets\/vendor\/supabase\/supabase-[\d.]+\.min\.js"><\/script>/, '<script src="supabase.js"></script>')
        .replace('</head>', `<link rel="stylesheet" href="${bridge}.css">\n</head>`)
        .replace('; upgrade-insecure-requests', '');
    if (!html.includes(`src="${bridge}.js"`) || !html.includes('src="supabase.js"') || /<script[^>]+src="(?:https?:)?\/\//i.test(html)) {
        throw Error('Unexpected native bootstrap');
    }
    fs.writeFileSync(entry, html);
};
