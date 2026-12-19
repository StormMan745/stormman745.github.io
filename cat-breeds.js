// The first entry is the original cat. Portraits use the same order as the mesh presets.
const PetCareCats = createBreedCatalog(6, add => {
    const gold = 0xffb33e, jade = 0x7ede8c, sky = 0x69caff;
    const milk = 0xfffaf1, coal = 0x292731;
    const plush = {width:1.09, chest:1.12, flap:.74, eyeSize:1.06, fluff:1.42, tail:1.25, height:.96, speed:.9};
    const silk = {ruff:.77, fluff:2.27, tail:1.65, plumed:true, chest:1.04};
    const lean = {width:.91, chest:.87, height:1.08, flap:1.22, narrow:true, muzzle:1.1, tail:.81, fluff:.46};
    const snow = {fur:milk, ear:0xf5ece4, cream:0xffffff, light:0xffffff, dark:0xc2b0ad, eyes:sky};
    const orange = {fur:0xe98b36, cream:0xffe6bc, ear:0xda6c30, light:0xffc273, dark:0x9c3d12, eyes:jade, collar:0x1b7c77};
    const smoke = {fur:0x78869f, cream:0x919fb3, light:0xacb9ce, dark:0x39435b, nose:0x544350, eyes:gold};
    const seal = {fur:0xf1dfbf, dark:0x462e2b, ear:0x46302e, light:0xb4937e, cream:0x765049, eyes:sky, nose:0x352331, point:true, collar:0x29648e};
    const brown = {fur:0xad8460, cream:0xffebce, light:0xe9bf92, dark:0x432821, ear:0x77402d, eyes:0xaad069};
    const black = {fur:coal, cream:0x423e48, dark:0x14111a, light:0x625466, nose:0x251920, eyes:gold};
    add('tabby','Серый полосатый','полосатая|табби|европейская короткошерстная|дворовый|домашняя|метис|tabby',{tabby:true});
    add('ginger','Рыжий полосатый','рыжая|рыжий|рыжик|ginger|orange tabby',{coatOnly:true,...orange,tabby:true,cheek:.07});
    add('tuxedo','Чёрно-белый','биколор|черно белая|смокинг|tuxedo',{coatOnly:true,...black,cream:milk,whiteV:true,eyes:jade,nose:0xd77974,collar:0x248277});
    add('calico','Трёхцветная','трехцветный|черепаховая с белым|калико|calico',{coatOnly:true,...snow,calico:true,dark:coal,eyes:0x95c757,collar:0xd7533c});
    add('black','Чёрный кот','черная|черный|бомбейская|бомбей|bombay|black',{coatOnly:true,...black,fluff:.8,eyeSize:1.06,collar:0xcd3741});
    add('white','Белая кошка','белый|белая|као мани|white|khao manee',{coatOnly:true,...snow,secondEye:gold,collar:0xa54872});

    add('british','Британская короткошёрстная','британец|британка|британская|британский|british shorthair',{...smoke,...plush,cheek:.14,collar:0x3d7681},'Британская');
    add('fold','Шотландская вислоухая','скоттиш фолд|скотиш фолд|шотландец|шотландская|вислоухая|вислоухий|scottish fold',{...plush,fur:0xc8afa0,cream:0xeddace,light:0xe8cbbb,dark:0x84655e,folded:true,cheek:.11,eyes:gold,collar:0x5c638c},'Скоттиш-фолд');
    add('straight','Шотландская прямоухая','скоттиш страйт|скотиш страйт|шотландский прямоухий|scottish straight',{...orange,...plush,fur:0xe4b16d,flap:.91,cream:0xfff6dd,shaded:true,cheek:.09},'Скоттиш-страйт');
    add('russian','Русская голубая','русский голубой|голубая|russian blue',{...smoke,...lean,fur:0x627587,flap:1.09,eyes:jade,collar:0x675383});
    add('siamese','Сиамская','сиам|сиамец|сиамский|siamese|seal point',{...lean,...seal,wideEars:1.12});
    add('ragdoll','Рэгдолл','регдол|рэгдол|регдолл|ragdoll',{...silk,...seal,whiteV:true,cream:milk,dark:0x75615c,ear:0x806660,nose:0xd77974,flap:.93,speed:.83});

    add('burmese','Бурманская','бурма|бурманский|burmese',{...seal,fur:0x845447,cream:0x603e38,light:0xb68667,eyes:gold,flap:.94,fluff:.52,collar:0x29716b});
    add('birman','Священная бирма','бирма|бирманская|бирманский|birman',{...seal,...silk,socks:true,flap:.9,eyes:0x4498ff,collar:0xb14643});
    add('bengal','Бенгальская','бенгал|бенгалец|бенгальский|bengal',{...brown,fur:0xd78a3e,rosettes:true,tabby:true,flap:.9,fluff:.52,height:1.07,chest:1.05,speed:1.16,collar:0x236e57});
    add('aby','Абиссинская','абиссинец|абиссинский|абик|abyssinian',{...lean,...orange,fur:0xbb5927,dark:0x562b23,shaded:true,eyes:gold,wideEars:1.09});
    add('maine','Мейн-кун','мейнкун|мейн кун|мэйн кун|мэйнкун|maine coon',{...brown,...silk,tabby:true,lynx:true,ruff:1.2,flap:1.12,width:1.05,height:1.09,chest:1.11,muzzle:1.21,tail:1.86,eyes:gold,collar:0x246e68});
    add('persian','Персидская','перс|персидский|персиянка|persian',{...snow,...plush,...silk,fur:0xffead5,ruff:1.13,flap:.67,muzzle:.73,cheek:.15,eyes:gold,eyeSize:1.07,fluff:2.8,collar:0x9e506a});

    add('siberian','Сибирская','сибиряк|сибирский|siberian',{...silk,fur:0x83736c,ear:0x52453c,dark:0x372d2a,light:0xd5c0a1,whiteV:true,tabby:true,width:1.07,eyes:jade,collar:0x46688b});
    add('neva','Невская маскарадная','невский маскарадный|невская|neva masquerade',{...seal,...silk,fur:0xebe8df,dark:0x555561,ear:0x5d5c66,cream:0x928e90,light:0xced3d7,tabby:true,socks:true,flap:.93,ruff:.98},'Невская');
    add('forest','Норвежская лесная','норвежская|норвежец|norwegian forest cat',{...orange,...silk,tabby:true,whiteV:true,lynx:true,flap:1.03,height:1.07,cream:milk,ruff:1.02,collar:0x475777},'Норвежская');
    add('oriental','Ориентальная','ориентал|ориентальная короткошерстная|oriental shorthair|oriental',{...lean,...black,fur:0x5f4034,light:0x997059,cream:0x805847,eyes:jade,wideEars:1.49,width:.85,collar:0x357777});
    add('sphynx','Сфинкс','канадский сфинкс|донской сфинкс|сфинкс канадский|сфинкс донской|сфинкс|sphynx|sphinx',{...lean,fur:0xd8a69e,cream:0xf0c7b1,light:0xf1c3ba,dark:0x8e6061,eyes:0x9bcc94,wrinkles:true,wideEars:1.32,fluff:0,tail:.57,eyeSize:1.06,collar:0x58488b});
    add('angora','Турецкая ангора','ангора|ангорская|ангорский|turkish angora',{...snow,...silk,width:.94,eyes:0x60bafa,ruff:.6,flap:1.1,narrow:true,collar:0x498686});

    add('van','Турецкий ван','ван|турецкая ванская|turkish van',{...snow,van:true,ear:0xdd702e,dark:0xae4417,eyes:gold,plumed:true,tail:1.43,fluff:1.52});
    add('bobtail','Курильский бобтейл','курилец|бобтейл|курильская|kurilian bobtail',{...brown,tabby:true,whiteV:true,bobtail:true,fluff:1.72,tail:1.65,chest:1.06,ruff:.49},'Бобтейл');
    add('munchkin','Манчкин','манчкин коротколапый|munchkin',{...orange,height:.74,whiteV:true,cream:milk,flap:.91,eyeSize:1.08,cheek:.09,speed:1.14});
    add('devon','Девон-рекс','девон|девонрекс|devon rex',{...lean,fur:0xbab1ab,cream:0xefded0,light:0xd5c8bb,dark:0x736363,wideEars:1.36,flap:1.09,eyeSize:1.1,eyes:jade,width:.96,fluff:.76,ripple:true});
    add('somali','Сомалийская','сомали|сомалиец|somali',{...silk,...orange,shaded:true,fur:0xc3642e,ear:0x963c1b,dark:0x60271c,flap:1.12,width:.94,tail:1.94});
    add('chinchilla','Серебристая шиншилла','шиншилла|британская шиншилла|персидская шиншилла|silver chinchilla',{...snow,...silk,fur:0xc3c7cf,light:0xe6e7ed,dark:0x777e91,shaded:true,eyes:jade,flap:.78,width:1.09,cheek:.12,collar:0x6d6992},'Шиншилла');
});
