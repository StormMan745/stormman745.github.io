// The grid uses one row per species. Only the model ID is saved with the pet.
const PetCareSmall = (() => {
    const catalogs = new Map();
    function species(animal, kind, label, example, entries) {
        const catalog = createBreedCatalog(6, add => {
            for (const [id,name,aliases,style,shortName] of entries) add(id,name,aliases,style,shortName);
        });
        catalogs.set(animal, {...catalog,animal,kind,label,example,field:'smallPetModel',row:catalogs.size});
    }

    species('🐰','rabbit','кролика','голландский',[
        ['snow','Белый великан','белый|белоснежный|white giant',{fur:0xfff9ef,ear:0xf5ebdf,iris:0x507f96}],
        ['lop','Вислоухий баран','баран|вислоухий|мини лоп|карликовый баран|holland lop|mini lop',{fur:0xd9a475,ear:0x8e573d,lop:true,blaze:true,fluff:1.32}],
        ['dutch','Голландский','голландская|черно белый|dutch',{fur:0x393846,ear:0x302d37,blaze:true,belt:true,ears:.79}],
        ['rex','Рекс','мини рекс|кастор рекс|rex',{fur:0xb8602e,ear:0x824225,ears:.88,fluff:.68}],
        ['lion','Львиноголовый','львиная голова|львиноголовая|lionhead',{fur:0xf0bc71,ear:0xbd8340,ears:.77,mane:1,fluff:2.6}],
        ['angora','Ангорский','ангорская|ангорский пуховый|ангора|angora',{fur:0xc2bfc4,ear:0x767689,mane:.83,fluff:3.3,tuft:true,iris:0x5d779f}]
    ]);
    species('🐹','hamster','хомяка','джунгарский',[
        ['syrian','Сирийский','сириец|золотистый|golden|syrian',{fur:0xe69742,ear:0xb0613b,patch:0x8d441e}],
        ['winter','Джунгарский','джунгарик|джунгарский хомяк|джунгарская|winter white|dzungarian',{fur:0x979392,ear:0x59535c,stripe:0x443b3c,round:true}],
        ['robo','Роборовского','робик|роборовский|roborovski',{fur:0xd3a675,ear:0xaa7854,brow:true,round:true}],
        ['pearl','Жемчужный','белый|жемчужный джунгарик|pearl',{fur:0xfff9ea,ear:0xdabdb8,stripe:0xcfbeb6,round:true,fluff:1.6}],
        ['panda','Панда','черно белый|сирийский панда|panda',{fur:0x36333d,ear:0x37323d,blaze:true,belt:true}],
        ['teddy','Ангорский','длинношерстный|тедди|ангорская|teddy bear',{fur:0xb87650,ear:0x793f2c,fluff:2.85,mane:.62,tuft:true}]
    ]);

    species('🐦','bird','птицы','канарейка',[
        ['canary','Канарейка','кенар|желтая канарейка|canary',{body:0xffc526,wing:0xe98311,face:0xffdb40,chest:0xffed86,beak:0xf29848,tuft:true}],
        ['finch','Зебровая амадина','амадина|зебровая|zebra finch',{body:0x908785,wing:0x64544f,face:0xa09d9d,chest:0xf5e2c7,beak:0xe54c1b,cheek:0xeb7532,bar:0x312c31,dots:true},'Амадина'],
        ['tit','Лазоревка','синица|синичка|blue tit',{body:0x6a9785,wing:0x367cca,face:0xfffdeb,chest:0xffda39,cap:0x2672b1,band:0x283450,beak:0x47404a}],
        ['bullfinch','Снегирь','снегирек|bullfinch',{body:0x7d8494,wing:0x31303e,face:0xf2533e,chest:0xf04433,cap:0x221f2b,bar:0x211e28,beak:0x272634,plump:true}],
        ['dove','Голубь','сизый голубь|голубка|pigeon|dove',{body:0x596c86,wing:0x9ca5bc,face:0x637b8f,chest:0x389794,beak:0x483e4c,iris:0xf88a35,ruff:true}],
        ['goldfinch','Щегол','щегол обыкновенный|goldfinch',{body:0xc38d5f,wing:0x272127,face:0xfff0d7,chest:0xffe6c2,cap:0x372b2c,mask:0xe82d29,accent:0xffc000,beak:0xecb684}]
    ]);
    species('🦜','parrot','попугая','корелла',[
        ['budgie','Волнистый','волнистик|волнистый попугай|зеленый волнистый|budgerigar|budgie',{body:0x77c735,wing:0x347139,face:0xffed32,chest:0x91cf39,beak:0xebb049,cheek:0x5454b6,waves:true}],
        ['cockatiel','Корелла','нимфа|корела|cockatiel',{body:0x848692,wing:0x4e505f,face:0xffdf55,chest:0xaba8ad,beak:0xa87e6a,cheek:0xf3611c,crest:0xffdd46}],
        ['lovebird','Неразлучник','розовощекий|розовощекий неразлучник|lovebird',{body:0x75b536,wing:0x1e8e59,face:0xff8557,chest:0xdad44b,cap:0xfa4028,beak:0xffce81,plump:true}],
        ['macaw','Сине-жёлтый ара','ара|макао|сине желтый|blue and gold macaw|macaw',{body:0x1088be,wing:0x1558aa,face:0xfff9e9,chest:0xffb314,cap:0x039477,beak:0x2c2934,accent:0x26b4ce,big:true},'Ара'],
        ['grey','Жако','серый попугай|african grey',{body:0x818691,wing:0x505568,face:0xc5c5c6,chest:0xaaaeba,cap:0x606673,beak:0x272431,iris:0xffcd6f,tail:0xc62739,big:true}],
        ['cockatoo','Какаду','желтохохлый|желтохохлый какаду|cockatoo',{body:0xfff9e9,wing:0xe9dfce,face:0xfffcf4,chest:0xffefbf,beak:0x454350,crest:0xffb600,plump:true,big:true}]
    ]);

    species('🐢','turtle','черепахи','красноухая',[
        ['slider','Красноухая','красноухая черепаха|красноухий|red eared slider',{skin:0x85b44c,shell:0x406725,plate:0x85b440,rim:0xf3cc61,mark:0xdc3720,aquatic:true}],
        ['steppe','Среднеазиатская','степная|сухопутная|среднеазиатская черепаха|russian tortoise',{skin:0xc79c60,shell:0x5e3d25,plate:0xae7836,rim:0xffda83}],
        ['star','Звёздчатая','индийская звездчатая|звездная|indian star tortoise',{skin:0xc18a42,shell:0x34281c,plate:0x503822,rim:0xffcb53,star:true,dome:1.23}],
        ['leopard','Леопардовая','пантеровая|леопардовая черепаха|leopard tortoise',{skin:0xd6ac78,shell:0x633f25,plate:0xe5b768,rim:0xffdf91,spots:true,dome:1.14}],
        ['painted','Расписная','расписная черепаха|украшенная|painted turtle',{skin:0x4e8d77,shell:0x244737,plate:0x34615a,rim:0xf58337,mark:0xffdb73,aquatic:true}],
        ['musk','Мускусная','обыкновенная мускусная|мускусная черепаха|musk turtle',{skin:0x827264,shell:0x433334,plate:0x725040,rim:0xd1a66e,mark:0xffdb96,dome:1.16,aquatic:true}]
    ]);
    species('🐠','fish','рыбки','золотая рыбка',[
        ['gold','Золотая рыбка','золотая|вуалехвост|goldfish',{body:0xff8721,dark:0xe1430e,fin:0xf7581b,edge:0xffdc64,belly:0xffefa4,fan:1.12}],
        ['clown','Рыба-клоун','клоун|амфиприон|оцеллярис|clownfish',{body:0xff7214,dark:0xe63808,fin:0xff8114,edge:0x29232a,belly:0xffb346,bands:true,fan:.77,depth:.83}],
        ['betta','Петушок','сиамский петушок|петушок вуалевый|бетта|betta',{body:0x2271cf,dark:0x302364,fin:0x3422a4,edge:0xff405d,belly:0x37cdce,fan:1.46,depth:.72,veil:true}],
        ['koi','Карп кои','кои|кохаку|koi',{body:0xfff9e9,dark:0xed3a17,fin:0xffdca4,edge:0xf47934,belly:0xffffff,depth:.72,patch:true,fan:.97}],
        ['tang','Голубой хирург','хирург|синий хирург|blue tang',{body:0x2b76f6,dark:0x13245e,fin:0x2764df,edge:0xffd42b,belly:0x61d0ff,fan:.85,ribbon:true},'Хирург'],
        ['angel','Скалярия','скалярия обыкновенная|скалярия зебра|angelfish',{body:0xd9e4ec,dark:0x323346,fin:0x94a2bc,edge:0xf5ae43,belly:0xfff5df,fan:.85,high:true,depth:1.15}]
    ]);
    return catalogs;
})();

// Separate atlas and account-gated selector. A costume never changes the recorded breed.
const PetCareWinter = (() => {
    const catalog = createBreedCatalog(4, add => {
        function look(id,name,keywords,mink,trim,wool,knit,light,extra) {
            add(id,name,keywords,{look:id,coatOnly:true,mink,trim,wool,knit,light,...extra});
        }
        look('frost','Синий помпон','классика|синяя шапка|коричневая шуба');
        look('labrador','Лабрадор в белом','лабрадор в белой шубе|пёс|лабрадор ретривер|labrador',0xf3f6ff,0xffffff,0x437fb4,0x89c9e8,0xc0d9fc);
        look('earflaps','Ушанка','клетка|красная шуба',0xaf303a,0xe7dcd5,0x583944,0x9d8585,0xff8a66,{plaid:true});
        look('sailor','Морской волк','капитан|матрос|якорь',0x1d3b6b,0xf5ebd7,0xcb3945,0xf5f2e7,0x2d99c4);
        look('toadstool','Мухомор','лес|гриб|зелёная шуба',0x386443,0xd6e69b,0xda393b,0xf57757,0x87be64);
        look('bunny','Зефирный заяц','зайчик|кролик|розовая шуба',0xf098b1,0xffedeb,0xd83869,0xffabc3,0xffd5ec);
        look('aviator','Полярный пилот','авиатор|очки|лётчик',0x985032,0xf4cb99,0x573635,0x57d6dc,0xd68758);
        look('wizard','Звездочёт','маг|волшебник|звёзды|фиолетовая шуба',0x413480,0xbfb5fc,0x7354ca,0x65e5ff,0x9071e4);
        look('panda','Панда','медвежонок|чёрно-белая шуба',0xf0f0ef,0x353144,0x282534,0xc5b7df,0xe9e9ff);
        look('orange','Мандаринка','мандарин|апельсин|оранжевая шуба',0xf06e25,0xffdfb2,0x137866,0x72c445,0xffb458);
        look('dj','Диджей','музыка|наушники|меломан',0x282052,0x8c65eb,0x147889,0x60ffe0,0x4a54bf);
        look('chef','Шеф-повар','кулинар|поварёнок|ложка',0xf5efe4,0xc94147,0x982e45,0xff807b,0xffe6d6);
    });
    return {...catalog, animal:'🐊',kind:'crocodile',field:'smallPetModel',label:'крокодила',
        example:'нильский крокодил',defaultId:catalog.models[0].id,alphabetic:catalog.models};
})();
