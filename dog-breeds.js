// IDs are saved per pet. Atlas positions follow declaration order, never display order.
function createBreedCatalog(columns, populate) {
    const models = [], byId = new Map(), phrases = new Map();
    const normalize = value => String(value || '').toLowerCase().replace(/ё/g,'е')
        .replace(/[À-ž]/g,c=>c.normalize('NFD')).replace(/[\u0300-\u036f]/g,'').replace(/[^а-яa-z]+/g,' ').trim();
    function add(id, name, aliases, style, label = name) {
        const words = [...new Set([name, label, ...aliases.split('|')].map(normalize).filter(Boolean))];
        const model = {id, name, label, style, words, index:models.length};
        models.push(model);
        byId.set(id,model);
        for (const word of words) phrases.set(word,model);
    }
    populate(add);
    // Exact match first. In free text, prefer the longest whole phrase, e.g.
    // "щенок бордер-колли" over the shorter name "колли".
    const keys = [...phrases.keys()].filter(k=>phrases.get(k)!==models[0]).sort((a,b) => b.length-a.length);
    function match(breed) {
        const name = normalize(breed);
        if (!name) return models[0];
        if (phrases.has(name)) return phrases.get(name);
        const text = ' '+name+' ';
        const key = keys.find(k => text.includes(' '+k+' '));
        return phrases.get(key) || models[0];
    }
    const collator = new Intl.Collator('ru');
    const alphabetic = [models[0],...models.slice(1).sort((a,b) => collator.compare(a.label,b.label))];
    function search(query) {
        const name = normalize(query);
        if (!name) return query.trim() ? [] : alphabetic;
        const terms = name.split(' ');
        return alphabetic.filter(model => model.words.some(word => terms.every(t => word.includes(t))))
            .sort((a,b) => Number(b.words.includes(name))-Number(a.words.includes(name)));
    }
    return {models, alphabetic, byId, match, search, columns};
}

const PetCareDogs = createBreedCatalog(12, add => {

    // Shared coat palettes and body shapes, with individual markings and proportions.
    const palette = (fur,ear,light,cream,dark,collar) => ({fur,ear,light,cream,dark,collar});
    const snow = palette(0xfaf8f1,0xeee8da,0xffffff,0xfffcf4,0xab9d96,0x197e86);
    const honey = palette(0xe5a052,0xb96831,0xffcc88,0xffedcd,0x924221,0x246585);
    const fox = palette(0xcc651f,0xb9561d,0xf79641,0xffe6bc,0x803016,0x287067);
    const ruby = palette(0x9e391c,0x7d2c19,0xe27532,0xc65829,0x461a17,0x21787b);
    const fawn = palette(0xdfb57b,0x543731,0xffdaa4,0xffe2b6,0x38282a,0x922f36);
    const cocoa = palette(0x704030,0x4a2c25,0xaa6541,0x925238,0x311c1d,0x208a82);
    const black = palette(0x302d33,0x211e24,0x5d5655,0x413b3c,0x15141c,0xb93928);
    const blue = palette(0x757983,0x535363,0xb6b8bf,0xc4c5c6,0x2d2935,0xa9352c);
    const salt = palette(0x666569,0x434044,0xdedbcf,0xf2eee3,0x272429,0x266b75);
    const tan = {...black, light:0xd6813f, cream:0xb76532, points:true};
    const tri = {...tan, cream:0xfff8e9, blaze:true};
    const tux = {...black, cream:0xfffdf5, blaze:true};
    const chestnut = {...ruby, cream:0xfff9f0, blaze:true};
    const spitz = {ears:'small', ruff:1, fluff:2.4, curl:true, tail:1.55, width:1.06, cheeks:true};
    const toy = {height:.74, chest:.87, eyeSize:.965, muzzle:.76, speed:1.18, tail:.71};
    const hound = {height:1.09, chest:.79, width:.82, muzzle:1.48, narrow:true, flap:.62, tail:.5};
    const mastiff = {height:1.05, chest:1.22, width:1.15, flap:.66, muzzle:.79, mask:true, tail:.75, speed:.72};
    const spaniel = {flap:1.3, wavy:true, fluff:1.8, height:.87, tail:.82, muzzle:.91};
    const poodle = {flap:1.04, curls:true, wavy:true, fluff:2.1, muzzle:1.16, width:.93, tail:1.1};
    const terrier = {height:.82, chest:.94, flap:.55, fold:true, speed:1.15, tail:.62};
    const schnauzer = {fold:true, flap:.62, beard:1, brows:true, fluff:1.52, muzzle:1.1, tail:.8};
    const collie = {ears:'tip', blaze:true, ruff:.83, fluff:1.76, tail:1.35, muzzle:1.15};
    const mountain = {height:1.04, width:1.08, chest:1.17, ruff:.93, fluff:2.15, flap:.89, speed:.79, tail:1.42};

    // The original models keep their IDs, colours and animation settings.
    add('classic','Классика','метис|дворняга|mixed breed',{});
    add('labrador','Лабрадор','лабрадор ретривер|labrador|labrador retriever|лабрик|lab',{
        fur:0xe4b572, ear:0xb9793a, light:0xf7dba4, cream:0xf5d8a4, dark:0x875332, collar:0x126e68,
        chest:1.08, width:1.04, muzzle:1.12, flap:.81, tail:.9, speed:.9});
    add('golden','Золотистый ретривер','голден|золотой ретривер|golden retriever|ретривер',{
        fur:0xd98b30, ear:0xbc6421, light:0xf6c776, cream:0xffe4ad, dark:0x883a19, collar:0x266385,
        wavy:true, fluff:2.5, width:1.02, muzzle:1.13, tail:1.44, speed:.87}, 'Голден');
    add('corgi','Вельш-корги пемброк','корги|вельш корги|corgi|пемброк|pembroke welsh corgi|pembroke|welsh corgi pembroke',{
        fur:0xd77a26, ear:0xc46622, light:0xf4af56, cream:0xfff5e7, dark:0x833a17, collar:0x256e60,
        ears:'round', height:.68, chest:1.09, width:1.13, blaze:true, fluff:1.5, speed:1.19}, 'Корги пемброк');
    add('husky','Сибирский хаски','хаски|husky|siberian husky',{
        fur:0x535f70, ear:0x354250, light:0x9ba8b5, cream:0xf4f8fc, dark:0x18202d, collar:0xb43d2d,
        ears:'point', eyes:0x64cafa, fluff:1.9, curl:true, tail:1.38, muzzle:1.09, speed:.82, nordic:true}, 'Хаски');
    add('shiba','Сиба-ину','сиба|шиба|сибаину|шибаину|шиба ину|shiba|shiba inu',{
        fur:0xd47022, ear:0xb44e1d, light:0xffb965, cream:0xffedd5, dark:0x873416, collar:0xb33134,
        ears:'small', height:.87, width:1.13, curl:true, tail:1.42, fluff:1.7, speed:.92, cheeks:true, eyeSize:.74});
    add('shepherd','Немецкая овчарка','овчарка|немецкая длинношерстная овчарка|немец|german shepherd|german shepherd dog|gsd',{
        fur:0xad622a, ear:0x503428, light:0xe49d51, cream:0xd9934b, dark:0x221f23, collar:0x366a68,
        ears:'tall', height:1.06, width:.96, muzzle:1.23, tail:1.17, speed:.73, mask:true, saddle:true});
    add('beagle','Бигль','beagle',{
        fur:0xad5520, ear:0x86391b, light:0xe1934b, cream:0xfff5e9, dark:0x292123, collar:0x26689b,
        height:.87, flap:1.19, blaze:true, tail:.79, speed:1.09, saddle:true});
    add('dachshund','Такса','dachshund|карликовая такса|кроличья такса',{
        fur:0x302529, ear:0x271f23, light:0xcc672a, cream:0xb65729, dark:0x120f14, collar:0x267d78,
        height:.64, chest:.88, width:.89, muzzle:1.41, flap:1.16, tail:.56, speed:1.12, points:true, narrow:true, length:1.24});
    add('dalmatian','Далматин','далматинец|dalmatian',{
        fur:0xf7f5ef, ear:0x252229, light:0xffffff, cream:0xfffdf5, dark:0x1e1c23, collar:0xbb362b,
        height:1.04, chest:.94, width:.93, muzzle:1.15, flap:.87, tail:.65, speed:1.02, spots:true});
    add('frenchie','Французский бульдог','французский бульдожка|француз|френчи|french bulldog|frenchie',{
        fur:0xc79568, ear:0x553735, light:0xf0cd99, cream:0xfff3e5, dark:0x352829, collar:0x35548b,
        ears:'bat', height:.74, chest:1.15, width:1.17, muzzle:.57, speed:1.06, flat:true, blaze:true});

    // Small companions, terriers and toy breeds.
    add('spitz','Немецкий шпиц','шпиц|малый шпиц|миттельшпиц|кляйншпиц|german spitz',{...honey,...spitz,height:.82,muzzle:.93});
    add('pomeranian','Померанский шпиц','померанец|пом|померанский карликовый шпиц|померанский|pomeranian|pom spitz',{...fox,...spitz,...toy,ruff:1.32,curl:true,tail:1.56,fluff:2.9,width:1.12},'Померанец');
    add('chihuahua','Чихуахуа','чихуа хуа|чихуа|чихуашка|чих|chihuahua',{...honey,...toy,ears:'fan',blaze:true,eyeSize:1.03,chest:.77,tail:.52});
    add('long-chi','Длинношёрстная чихуахуа','чихуахуа длинношерстная|long haired chihuahua|long coat chihuahua',{...tri,...toy,ears:'fan',fluff:2,ruff:.77,fringe:true},'Чихуахуа д/ш');
    add('yorkie','Йоркширский терьер','йорк|йоркшир|йорик|yorkie|yorkshire terrier',{...honey,...toy,ears:'point',ear:0x684339,fur:0x675651,light:0xecad60,cream:0xf2bc74,beard:.92,brows:true,points:true,fluff:1.85,topknot:true},'Йорк');
    add('biewer','Бивер-йорк','бивер|бивер йоркширский терьер|biewer terrier|biewer yorkie',{...tri,...toy,ears:'small',ear:0x834326,beard:1,brows:true,fluff:2,topknot:true});
    add('russian-toy','Русский той','той|той терьер|тойтерьер|русский той терьер|russian toy|russian toy terrier',{...tan,...toy,ears:'tall',chest:.73,width:.91,height:.83,muzzle:.97});
    add('toy-poodle','Той-пудель','тойпудель|toy poodle',{...fox,...poodle,...toy,cream:0xec9e5e,muzzle:.9,flap:.92});
    add('mini-poodle','Карликовый пудель','мини пудель|миниатюрный пудель|miniature poodle|mini poodle',{...cocoa,...poodle,height:.86,flap:1.13,muzzle:1});
    add('poodle','Пудель','королевский пудель|большой пудель|малый пудель|poodle|standard poodle',{...snow,...poodle,height:1.09,chest:.88,eyeSize:.8});
    add('maltese','Мальтийская болонка','мальтезе|мальтез|болонка|maltese',{...snow,...toy,beard:.85,flap:1.13,fluff:2.11,topknot:true},'Мальтезе');
    add('bichon','Бишон-фризе','бишон|французская болонка|bichon frise|bichon',{...snow,...poodle,...toy,ruff:1.08,width:1.11,flap:.69,fluff:2.8});
    add('havanese','Гаванский бишон','хаванез|гаванская болонка|havanese',{...honey,...toy,beard:.85,blaze:true,wavy:true,flap:1.04,fluff:2.22});
    add('shih-tzu','Ши-тцу','шитцу|ши цу|шицу|ши тсу|шитсу|shih tzu|shihtzu',{...fawn,...toy,eyeSize:1,blaze:true,beard:.9,topknot:true,fluff:2.3,muzzle:.55,ear:0x51352c,cream:0xfff8eb,width:1.11});
    add('pekingese','Пекинес','pekingese',{...honey,...toy,flat:true,ruff:1.12,fluff:2.45,muzzle:.49,width:1.17,height:.65,ear:0x753925,flap:.97,dark:0x3e2723});
    add('chin','Японский хин','хин|japanese chin',{...tux,...toy,flap:.94,wavy:true,width:1.1,muzzle:.48,ruff:.94,fluff:2.25});
    add('papillon','Папильон','папийон|паппильон|континентальный той спаниель|papillon',{...chestnut,...toy,ears:'fan',fringe:true,ruff:.58,fluff:2.25,muzzle:1.01,ear:0x4a2d24});
    add('crested','Китайская хохлатая','кхс|chinese crested',{...fawn,fur:0xaa8380,cream:0xe9d7c2,ear:0xd9c7af,fringe:true,crest:true,ears:'fan',chest:.76,width:.88,fluff:.35,tail:.55,muzzle:1.17});
    add('pug','Мопс','мопсик|pug',{...fawn,...toy,flat:true,fold:true,flap:.53,wrinkles:true,eyeSize:1.04,muzzle:.49,width:1.16,chest:1.09,curl:true});
    add('griffon','Брюссельский гриффон','брюссельский грифон|brussels griffon|griffon bruxellois',{...fox,...toy,...schnauzer,width:1.09,flat:true,muzzle:.47,cream:0x73432a,ear:0x70311e,beard:.92},'Брюсс. гриффон');
    add('pinscher','Цвергпинчер','карликовый пинчер|цверг пинчер|мини пинчер|миниатюрный пинчер|miniature pinscher|min pin',{...tan,...toy,ears:'point',width:.88,muzzle:1.13,height:.86});
    add('jack','Джек-рассел-терьер','джек рассел|джек рассэл терьер|джек расселл терьер|джекрассел|джек расел|джек рассэл|jack russell terrier|jack russell|jack russel|jack russel terrier|jrt',{...snow,...terrier,ear:0xb55d27,dark:0x9e4619,patch:true,muzzle:1.1},'Джек-рассел');
    add('fox-terrier','Фокстерьер','гладкошерстный фокстерьер|фокс терьер|smooth fox terrier|fox terrier',{...chestnut,...terrier,flap:.64,height:.98,width:.89,muzzle:1.28,saddle:true,dark:0x352529});
    add('wire-fox','Жесткошёрстный фокстерьер','фокстерьер жесткошерстный|wire fox terrier',{...honey,...schnauzer,cream:0xfffbeb,dark:0x312523,blaze:true,width:.87,saddle:true,muzzle:1.28},'Фокстерьер ж/ш');
    add('westie','Вест-хайленд-уайт-терьер','вестик|вест хайленд|вест терьер|вест хайленд вайт терьер|westie|west highland white terrier',{...snow,...toy,ears:'small',beard:.63,ruff:.73,fluff:2.4,muzzle:1.01},'Вест-хайленд');
    add('scottie','Скотч-терьер','скотчтерьер|шотландский терьер|scottish terrier|scottie',{...black,...schnauzer,ears:'point',height:.72,beard:1.31,width:.9,muzzle:1.27});
    add('cairn','Керн-терьер','керн|cairn terrier',{...fawn,...schnauzer,ears:'small',height:.74,cream:0xb4977a,beard:.65,mask:true});
    add('norwich','Норвич-терьер','норвич|norwich terrier',{...fox,...schnauzer,ears:'point',height:.69,beard:.62,cream:0xf8bc70});
    add('yagd','Ягдтерьер','немецкий охотничий терьер|ягд терьер|jagdterrier',{...tan,...terrier,fluff:1.21,muzzle:1.12,beard:.43,width:.92});
    add('airedale','Эрдельтерьер','эрдель|эрдель терьер|airedale terrier',{...honey,...schnauzer,fur:0xb76528,cream:0xe2944b,saddle:true,dark:0x231e21,height:1.08,width:.87,muzzle:1.29});
    add('mini-schnauzer','Цвергшнауцер','мини шнауцер|цверг шнауцер|цверг|миниатюрный шнауцер|miniature schnauzer',{...salt,...schnauzer,height:.79,width:.95,points:true,beard:1.15});
    add('schnauzer','Миттельшнауцер','шнауцер|миттель|миттель шнауцер|standard schnauzer|schnauzer',{...salt,...schnauzer,fur:0x413f42,cream:0xada99f,beard:1.24,muzzle:1.22,height:.98});
    add('giant-schnauzer','Ризеншнауцер','ризен|ризен шнауцер|гигантский шнауцер|giant schnauzer',{...black,...schnauzer,height:1.12,chest:1.1,beard:1.33,muzzle:1.28});

    // Herders, northern breeds and mountain dogs.
    add('cardigan','Вельш-корги кардиган','корги кардиган|кардиган|cardigan welsh corgi|cardigan corgi|welsh corgi cardigan',{...tri,ears:'round',chest:1.04,height:.69,width:1.08,tail:1.09,fluff:1.63},'Корги кардиган');
    add('aussie','Австралийская овчарка','аусси|австралиец|aussie|australian shepherd',{...tri,...collie,ears:null,fold:true,flap:.72,fur:0x858793,merle:true,eyes:0x7bc7ed},'Аусси');
    add('mini-aussie','Миниатюрная американская овчарка','мини аусси|миниатюрная австралийская овчарка|миниатюрная американская|miniature american shepherd|mini aussie',{...chestnut,...collie,ears:null,fold:true,flap:.66,fur:0xca936c,merle:true,height:.83,eyes:0x88cede},'Мини-аусси');
    add('collie','Колли','длинношерстный колли|шотландская овчарка|rough collie|collie',{...honey,...collie,width:.85,muzzle:1.46,narrow:true,ruff:1.05,saddle:true,dark:0x66371e});
    add('border','Бордер-колли','бордер|бордерколли|border collie|bordercollie',{...tux,...collie,ruff:.66,fluff:1.6,ear:0x171820,speed:1.13});
    add('sheltie','Шелти','шетландская овчарка|shetland sheepdog|sheltie',{...fox,...collie,ear:0x512b23,cream:0xfff9ef,height:.82,muzzle:1.24,width:.91,blaze:true,ruff:1.17});
    add('heeler','Австралийская пастушья собака','австралийский хилер|хилер|голубой хилер|australian cattle dog|blue heeler|queensland heeler',{...blue,ears:'point',ear:0x262533,patch:true,ticks:true,points:true,light:0xd4874a,muzzle:1.18},'Хилер');
    add('kelpie','Австралийский келпи','келпи|australian kelpie',{...cocoa,ears:'point',points:true,width:.94,light:0xe69651,cream:0xd68d55,muzzle:1.21,tail:.76},'Келпи');
    add('malinois','Бельгийская овчарка малинуа','бельгийская овчарка|малинуа|малинуа бельгийская овчарка|malinois|belgian shepherd|belgian malinois',{...fawn,fur:0xc98746,ears:'tall',mask:true,height:1.07,chest:.89,width:.9,muzzle:1.25,tail:.77},'Малинуа');
    add('tervuren','Бельгийская овчарка тервюрен','тервюрен|тервурен|belgian tervuren|tervueren',{...honey,ears:'point',ear:0x362623,dark:0x292124,mask:true,saddle:true,ruff:1,fluff:2.17,muzzle:1.27},'Тервюрен');
    add('groenendael','Бельгийская овчарка грюнендаль','грюнендаль|groenendael|belgian sheepdog',{...black,ears:'point',height:1.07,fluff:2.13,ruff:.94,width:.94,muzzle:1.23},'Грюнендаль');
    add('swiss','Белая швейцарская овчарка','бшо|швейцарская овчарка|white swiss shepherd|berger blanc suisse',{...snow,ears:'tall',ruff:.68,fluff:1.74,width:.96,muzzle:1.22,height:1.08,tail:1.24},'Белая швейцарская');
    add('veo','Восточноевропейская овчарка','вео|восточно европейская овчарка|east european shepherd|eastern european shepherd',{...blue,cream:0xe7c491,light:0xe8c999,ear:0x272429,ears:'tall',mask:true,saddle:true,width:1.03,height:1.12,muzzle:1.25,tail:1.08},'ВЕО');
    add('bobtail','Бобтейл','староанглийская овчарка|old english sheepdog|bobtail',{...snow,...mountain,beard:1.29,brows:true,fluff:2.84,ruff:1.17,saddle:true,dark:0x61636a,ear:0x8e8d95,crest:true});
    add('bernese','Бернский зенненхунд','бернец|берн|зенненхунд|bernese mountain dog|berner sennenhund',{...tri,...mountain,light:0xb15b28,blaze:true});
    add('swiss-mountain','Большой швейцарский зенненхунд','гросс|швейцарский зенненхунд|greater swiss mountain dog',{...tri,height:1.09,chest:1.17,flap:.82,muzzle:1.13,light:0xdd863c},'Гросс');
    add('st-bernard','Сенбернар','сен бернар|сенбернард|saint bernard|st bernard',{...chestnut,...mountain,mask:true,ear:0x322224,fur:0xc57437,light:0xe49353,flap:1.02,width:1.17,muzzle:.92});
    add('moscow','Московская сторожевая','москвич|moscow watchdog',{...honey,...mountain,ear:0x452a24,cream:0xfff6e8,blaze:true,patch:true,saddle:true,muzzle:1.14});
    add('caucasian','Кавказская овчарка','кавказец|caucasian shepherd|caucasian ovcharka',{...fawn,...mountain,fur:0xa78a6d,mask:true,flap:.58,ruff:1.32,fluff:2.85,width:1.16});
    add('alabai','Среднеазиатская овчарка','алабай|алабаи|сао|средне азиатская овчарка|alabai|central asian shepherd',{...snow,...mountain,flap:.46,ruff:.46,patch:true,ear:0xba884d,dark:0xb88961,fluff:1.21,width:1.14},'Алабай');
    add('pyrenees','Пиренейская горная собака','большая пиренейская|great pyrenees|pyrenean mountain dog',{...snow,...mountain,flap:.76,ruff:1.1,muzzle:1.18},'Пиренейская');
    add('newfoundland','Ньюфаундленд','водолаз|ньюф|newfoundland|newfie',{...black,...mountain,fluff:2.65,wavy:true,ruff:1.23,width:1.19,muzzle:.93});
    add('leonberger','Леонбергер','leonberger',{...honey,...mountain,ear:0x4a2d24,mask:true,dark:0x352523,ruff:1.28,muzzle:1.13,height:1.12});
    add('samoyed','Самоед','самоедская лайка|самоедская собака|самоедский шпиц|samoyed',{...snow,...spitz,ruff:1.11,fluff:2.8,muzzle:1.06,eyeSize:.8});
    add('malamute','Аляскинский маламут','маламут|alaskan malamute|malamute',{...salt,...spitz,nordic:true,cheeks:false,fluff:2.56,chest:1.12,width:1.14,height:1.04,speed:.83},'Маламут');
    add('laika','Западносибирская лайка','лайка|зсл|западно сибирская лайка|west siberian laika|laika',{...fawn,ears:'point',ear:0xa48062,fur:0xb69b77,cheeks:true,curl:true,muzzle:1.21,fluff:1.68,width:.97,tail:1.19},'Лайка ЗСЛ');
    add('rel','Русско-европейская лайка','рэл|рел|russo european laika',{...tux,ears:'point',curl:true,muzzle:1.14,fluff:1.73,tail:1.25},'Лайка РЕЛ');
    add('yakut','Якутская лайка','якутка|yakutian laika',{...snow,ears:'point',ear:0x383740,dark:0x33323a,patch:true,eyes:0x89d7fe,curl:true,fluff:2.21,ruff:.65,tail:1.26});
    add('akita','Акита-ину','акита|акитаину|акита ину японская|японская акита|akita inu|akita',{...honey,...spitz,fur:0xd8873e,height:1.08,ruff:.43,fluff:1.92,width:1.13,muzzle:1.16,eyeSize:.72,speed:.81});
    add('american-akita','Американская акита','большая японская собака|american akita',{...fawn,...spitz,cheeks:false,width:1.19,ruff:.84,height:1.05,mask:true,ear:0x36252a,cream:0xfff7df,eyeSize:.77});
    add('chow','Чау-чау','чаучау|чау|chow chow|chow',{tongue:0x715482,...fox,...spitz,ruff:1.42,fluff:3,muzzle:.78,eyeSize:.75,cream:0xdf9254,width:1.15,wrinkles:true,speed:.69});
    add('keeshond','Кеесхонд','вольфшпиц|вольф шпиц|кеесхунд|keeshond|wolfspitz',{...salt,...spitz,cheeks:false,mask:true,saddle:true,ruff:1.28,fluff:2.69,muzzle:1.06,height:.93});
    add('japanese-spitz','Японский шпиц','japanese spitz',{...snow,...spitz,ears:'point',ruff:.89,height:.8,width:.97,muzzle:1.04});
    add('basenji','Басенджи','бассенджи|басенжи|basenji',{...chestnut,fur:0xc36833,ear:0xa75128,ears:'point',wrinkles:true,chest:.87,height:.94,width:.89,tail:.66,curl:true});

    // Guard dogs, bulldogs and pinschers.
    add('rottweiler','Ротвейлер','ротвайлер|ротвейллер|ротти|rottweiler|rottie',{...tan,chest:1.19,height:1.02,width:1.13,flap:.69,muzzle:1.03,light:0xc46631,speed:.83});
    add('doberman','Доберман','доберман пинчер|dobermann|doberman pinscher|doberman',{...tan,ears:'tall',chest:.89,height:1.1,width:.85,muzzle:1.34,narrow:true,tail:.61});
    add('german-pinscher','Немецкий пинчер','пинчер|german pinscher',{...ruby,fold:true,flap:.63,height:.95,chest:.89,width:.9,muzzle:1.15,tail:.65});
    add('boxer','Боксёр','немецкий боксер|boxer|deutscher boxer',{...fawn,fur:0xb4602a,cream:0xfff6e8,flap:.62,fold:true,flat:true,blaze:true,muzzle:.72,chest:1.1,width:1.05,tail:.72});
    add('bulldog','Английский бульдог','бульдог|english bulldog|british bulldog|bulldog',{...honey,cream:0xfffbef,fold:true,flat:true,blaze:true,wrinkles:true,flap:.49,height:.74,width:1.24,chest:1.26,muzzle:.51});
    add('american-bulldog','Американский бульдог','амбуль|american bulldog',{...snow,fold:true,flap:.61,patch:true,ear:0x995834,dark:0x8c4a26,muzzle:.84,width:1.14,chest:1.18});
    add('boston','Бостон-терьер','бостонский терьер|бостон|boston terrier',{...tux,ears:'bat',flat:true,eyeSize:.97,height:.84,muzzle:.58,width:1.05,ear:0x15141c});
    add('bull-terrier','Бультерьер','буль терьер|миниатюрный бультерьер|bull terrier|bullterrier',{...snow,ear:0xede3d9,ears:'point',patch:true,dark:0x2a2022,eyeSize:.67,muzzle:1.29,width:.88,height:.92,chest:1.15,bridge:true});
    add('amstaff','Американский стаффордширский терьер','амстафф|амстаф|стафф|стаф|стаффорд|стаффордширский терьер|american staffordshire terrier|amstaff',{...blue,fold:true,flap:.47,blaze:true,cream:0xfff7f0,width:1.16,chest:1.18,muzzle:.97},'Амстафф');
    add('staffy','Стаффордширский бультерьер','стаффбуль|стаффи|стафбуль|staffordshire bull terrier|staffy',{...black,fold:true,flap:.5,width:1.17,muzzle:.88,chest:1.17,height:.84,cream:0xfff8ec,brindle:true},'Стаффбуль');
    add('pitbull','Американский питбультерьер','питбуль|питбультерьер|пит буль|американский питбуль|pitbull|pit bull|american pit bull terrier|apbt',{...chestnut,fold:true,flap:.47,fur:0xbe673d,ear:0x984729,width:1.12,chest:1.11,muzzle:1.03,tail:.74},'Питбуль');
    add('bully','Американский булли','булли|булли покет|american bully|pocket bully',{...blue,flap:.4,fold:true,cream:0xfff8f0,width:1.27,height:.76,chest:1.32,muzzle:.75,eyes:0x81bada,merle:true},'Булли');
    add('shar-pei','Шарпей','шар пей|shar pei|sharpei',{tongue:0x795575,...honey,flap:.42,fold:true,wrinkles:true,cream:0xc47a48,width:1.15,chest:1.12,height:.94,muzzle:1.03,curl:true});
    add('corso','Кане-корсо','кане корсо итальяно|канекорсо|корсо|итальянский мастиф|cane corso',{...black,...mastiff,flap:.64,fur:0x48464b,muzzle:.87,width:1.18,cream:0x797374});
    add('mastiff','Английский мастиф','мастиф|english mastiff|mastiff',{...fawn,...mastiff,wrinkles:true,flap:.78,width:1.19,height:1.1});
    add('bullmastiff','Бульмастиф','буль мастиф|bullmastiff',{...fawn,...mastiff,fur:0xbd713d,wrinkles:true,height:.99,muzzle:.72,ear:0x332427,brindle:true});
    add('tibetan','Тибетский мастиф','тибетский дог|tibetan mastiff',{...tan,...mountain,ruff:1.47,fluff:3.1,width:1.19,curl:true,flap:.76,light:0xd07129});
    add('bordeaux','Бордоский дог','бордосский дог|французский мастиф|dogue de bordeaux',{...ruby,...mastiff,mask:false,wrinkles:true,fur:0xb45c33,cream:0x98472a,flap:.69,width:1.23,muzzle:.76});
    add('dane','Немецкий дог','дог|датский дог|great dane',{...blue,height:1.19,chest:.98,width:.93,mask:true,muzzle:1.28,flap:.84,tail:.64,speed:.76});
    add('argentino','Аргентинский дог','аргентинский мастиф|dogo argentino',{...snow,fold:true,flap:.57,width:1.09,chest:1.17,height:1.06,tail:.67});
    add('black-terrier','Русский чёрный терьер','рчт|черный терьер|черный русский терьер|black russian terrier',{...black,...mountain,...schnauzer,crest:true,beard:1.26,fluff:2.6,ruff:.67},'Чёрный терьер');
    add('cavalier','Кавалер-кинг-чарльз-спаниель','кавалер|кавалер кинг чарльз|кавалер кинг чарльз спаниэль|кинг чарльз спаниель|ккчс|cavalier king charles spaniel|cavalier|cav',{...chestnut,...spaniel,...toy,flap:1.32,eyeSize:1.01,fluff:2.1,ear:0x9a3b1b},'Кавалер');
    add('cocker','Английский кокер-спаниель','кокер|кокер спаниель|английский кокер|english cocker spaniel|english cocker',{...honey,...spaniel,cream:0xf0af6a,flap:1.43,fluff:2.17,muzzle:1.08},'Английский кокер');
    add('american-cocker','Американский кокер-спаниель','американский кокер|american cocker spaniel|cocker spaniel',{...cocoa,...spaniel,flap:1.4,curls:true,fluff:2.28,muzzle:.81,eyeSize:.97},'Американский кокер');
    add('russian-spaniel','Русский охотничий спаниель','спаниель|русский спаниель|рос|russian spaniel',{...tux,...spaniel,ticks:true,flap:1.29,width:.91,muzzle:1.22},'Русский спаниель');
    add('springer','Английский спрингер-спаниель','спрингер|спрингер спаниель|english springer spaniel|springer spaniel',{...cocoa,...spaniel,blaze:true,cream:0xfff6ed,height:1,muzzle:1.16,flap:1.17},'Спрингер');
    add('brittany','Бретонский эпаньоль','эпаньоль бретон|бретон|бретонский спаниель|brittany|brittany spaniel',{...honey,...spaniel,ticks:true,ear:0xaa491c,blaze:true,cream:0xfffaf4,flap:.87,muzzle:1.11,height:.98},'Эпаньоль-бретон');
    add('basset','Бассет-хаунд','басет|бассет|бассетхаунд|basset hound|basset',{...chestnut,height:.66,flap:1.58,length:1.18,muzzle:1.28,saddle:true,width:1.01,tail:.76,speed:.81});
    add('bloodhound','Бладхаунд','блад хаунд|bloodhound',{...ruby,fur:0xaf6330,cream:0xd28a53,dark:0x3e231d,height:1.1,width:1.03,flap:1.51,muzzle:1.31,saddle:true,wrinkles:true,tail:.75});
    add('kurzhaar','Курцхаар','немецкая короткошерстная легавая|курцхар|german shorthaired pointer|gsp|kurzhaar',{...cocoa,cream:0xfef5eb,ticks:true,flap:.99,height:1.08,width:.89,muzzle:1.32,tail:.68});
    add('drahthaar','Дратхаар','дратхар|немецкая жесткошерстная легавая|german wirehaired pointer|drahthaar',{...cocoa,cream:0xb99d87,ticks:true,height:1.09,flap:.91,width:.93,beard:.92,brows:true,muzzle:1.29});
    add('korthals','Гриффон Кортальса','грифон кортальса|wirehaired pointing griffon|korthals griffon',{...salt,ear:0x6a483d,fur:0x8f7264,cream:0xdbccba,ticks:true,flap:.86,beard:1.04,brows:true,fluff:1.82,width:.96,muzzle:1.25});
    add('vizsla','Венгерская выжла','выжла|вижла|vizsla|hungarian pointer',{...ruby,height:1.06,fur:0xc56126,ear:0x9f4f28,cream:0xda8742,flap:1.12,width:.91,muzzle:1.28,tail:.64},'Выжла');
    add('weimaraner','Веймаранер','веймарская легавая|веймаранер|weimaraner',{...blue,fur:0x978780,ear:0x756760,cream:0xc7b7ab,eyes:0x95c1ce,height:1.1,flap:1.15,width:.91,muzzle:1.3,tail:.65});
    add('ridgeback','Родезийский риджбек','риджбек|родезийский риджбэк|rhodesian ridgeback',{...honey,height:1.09,mask:true,fur:0xbf6733,ear:0x753a24,flap:.82,dark:0x4b2d26,muzzle:1.2,tail:.66},'Риджбек');
    add('irish','Ирландский сеттер','красный сеттер|ирландец|irish setter',{...ruby,...spaniel,height:1.1,flap:1.11,width:.88,muzzle:1.33,tail:1.37});
    add('english-setter','Английский сеттер','сеттер|english setter',{...snow,...spaniel,height:1.08,ticks:true,patch:true,ear:0x38313a,dark:0x2c2327,flap:1.13,width:.94,muzzle:1.29,tail:1.34});
    add('gordon','Шотландский сеттер','гордон|сеттер гордон|gordon setter',{...tan,...spaniel,height:1.08,width:.93,muzzle:1.24,flap:1.16,tail:1.26},'Сеттер-гордон');
    add('borzoi','Русская псовая борзая','борзая|русская борзая|рпб|borzoi|russian wolfhound',{...snow,...hound,ear:0xbf8e63,dark:0xba8051,patch:true,wavy:true,fluff:1.92,ruff:.63,tail:1.21},'Русская борзая');
    add('afghan','Афганская борзая','афган|afghan hound',{...fawn,...hound,ear:0xd8ae7e,mask:true,crest:true,flap:1.6,wavy:true,fluff:2.36,tail:1.26});
    add('greyhound','Грейхаунд','английская борзая|greyhound',{...tux,...hound,fold:true,flap:.49,height:1.15});
    add('whippet','Уиппет','уипет|малая английская борзая|whippet',{...honey,...hound,fold:true,flap:.46,brindle:true,height:.99,blaze:true,cream:0xfff7ea});
    add('italian','Левретка','итальянская борзая|итальянский грейхаунд|italian greyhound',{...blue,...hound,height:.91,flap:.46,eyeSize:.94,width:.81,cream:0xfff8f4,muzzle:1.26});
    add('water','Португальская водяная собака','португальская водная собака|portuguese water dog',{...tux,...poodle,ruff:.82,beard:.86,flap:.94,width:1.01},'Португальская водяная');

    add('bolonka','Русская цветная болонка','цветная болонка|русская болонка|рцб|russian tsvetnaya bolonka|russian bolonka',{...cocoa,...toy,fur:0x9a6544,ear:0x65402e,cream:0xe1b785,wavy:true,flap:.86,ruff:.58,fluff:2.48,beard:.86,curls:true,topknot:true},'Цветная болонка');
    add('east-laika','Восточносибирская лайка','всл|восточно сибирская лайка|east siberian laika',{...tan,ears:'point',height:1.04,fluff:2.17,muzzle:1.14,curl:true,tail:1.29,ruff:.66,cream:0xf9dfb9,light:0xd1924e},'Лайка ВСЛ');
    add('long-dachshund','Длинношёрстная такса','такса длинношерстная|такса д ш|длинношерстная миниатюрная такса|long haired dachshund|longhaired dachshund',{...ruby,...spaniel,height:.64,length:1.24,chest:.89,width:.9,muzzle:1.35,narrow:true,ruff:.57,tail:1.04,flap:1.2},'Такса д/ш');
    add('wolfhound','Ирландский волкодав','волкодав|irish wolfhound',{...salt,...hound,height:1.16,chest:.98,width:.95,fluff:1.83,beard:.84,brows:true,flap:.65,muzzle:1.36,ear:0x5c5655,cream:0xb8ab96},'Волкодав');

    // Crossbreeds.
    add('maltipoo','Мальтипу','мальти пу|мальтипоо|малтипу|мальти пудель|maltipoo|malti poo',{...honey,...poodle,...toy,fur:0xffdeb0,ear:0xe9b585,beard:.58,flap:.89,width:1.07});
    add('cavapoo','Кавапу','кава пу|каводль|cavapoo|cavoodle',{...chestnut,...poodle,...toy,blaze:true,flap:1.21,beard:.62});
    add('cockapoo','Кокапу','кокерпу|кокер пудель|cockapoo',{...cocoa,...poodle,flap:1.25,height:.84,beard:.85,muzzle:.96,cream:0xeabb89});
    add('labradoodle','Лабрадудль','лабрадудель|labradoodle',{...cocoa,...poodle,beard:.92,flap:.84,chest:1.06,width:1.06,fluff:2.48});
    add('goldendoodle','Голдендудль','голдендудель|голден дудль|goldendoodle',{...honey,...poodle,beard:.84,fluff:2.33,ear:0xd38843,muzzle:1.09,height:1.05,width:1.07});
    add('pomsky','Помски','помски хаски|pomsky',{...blue,...spitz,...toy,cream:0xfff9ee,ear:0x464452,nordic:true,cheeks:false,eyes:0x78cff8,fluff:2.54,tail:1.36});

});
