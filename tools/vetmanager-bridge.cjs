// Run on the clinic's server behind its HTTPS reverse proxy. No patient logs.
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const {createHash,timingSafeEqual} = require('node:crypto');
const path = require('node:path');
const endpoint = 'https://qexiyikdmdbdxgusqnee.supabase.co/functions/v1/petcare-clinic-sync';
const digest = value => createHash('sha256').update(value).digest();
function bridge(config, directory, request = fetch) {
    if (!/^[a-zA-Z0-9_-]{32,128}$/.test(config.secret || '')) throw Error('A random webhook secret is required');
    const patients = new Map();
    for (const {clinic,patient,file} of config.patients) {
        const key = clinic + '/' + patient;
        if (!/^[1-9]\d*\/[1-9]\d*$/.test(key) || patients.has(key)) throw Error('Invalid or duplicate clinic/patient binding');
        const setup = JSON.parse(fs.readFileSync(path.resolve(directory,file),'utf8'));
        if (setup.format !== 'petcare-clinic-v1' || setup.endpoint !== endpoint ||
            !/^Bearer pc_clinic_[A-Za-z0-9_-]{43}$/.test(setup.authorization)) throw Error('Invalid PetCare configuration');
        patients.set(key,setup.authorization);
    }
    return async function handle(body) {
        const input = new URLSearchParams(body);
        const field = name => input.get('data['+name+']') || '';
        if (!timingSafeEqual(digest(input.get('params[dop_param1]')||''),digest(config.secret))) return 403;
        if (!['medicalCardsAdd','medicalCardsEdit'].includes(input.get('name'))) return 204;
        const authorization = patients.get(field('clinic_id')+'/'+field('patient_id'));
        if (!authorization) return 204;
        const id = field('id'), date = field('date_create').slice(0,10);
        if (!/^\d{1,32}$/.test(id) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 400;
        const record = {kind:'visit',date,name:'Приём ветеринара',note:field('description').trim(),
            diagnosis:field('diagnos_text').trim(),prescription:field('recomendation').trim()};
        if (!record.note && !record.diagnosis && !record.prescription) return 204;
        const eventId = 'vm-'+id+'-'+digest(JSON.stringify(record)).toString('hex');
        const response = await request(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
            headers:{Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify({eventId,record})});
        if (response.ok && (await response.json()).accepted) return 200;
        return response.status === 429 ? 429 : 502;
    };
}
if (require.main === module) {
    const file = path.resolve(process.argv[2]);
    const handle = bridge(JSON.parse(fs.readFileSync(file,'utf8')),path.dirname(file));
    http.createServer({requestTimeout:20000},async (req,res) => {
        const finish = code => res.writeHead(code,{'Cache-Control':'no-store'}).end();
        if (req.method !== 'POST' || req.url !== '/vetmanager') return finish(404);
        if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type']||'')) return finish(415);
        try {
            const chunks = [];
            let size = 0;
            for await (const chunk of req) {
                size += chunk.length;
                if (size > 262144) return finish(413);
                chunks.push(chunk);
            }
            finish(await handle(Buffer.concat(chunks).toString('utf8')));
        } catch { finish(503); }
    }).listen(Number(process.env.PORT||9081),'127.0.0.1');
}
module.exports = bridge;
