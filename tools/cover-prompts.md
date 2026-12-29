# Фотопейзажи PetCare

Три текстуры созданы встроенным инструментом ImageGen. Каждая содержит четыре пейзажа в сетке 2 × 2. Для публикации текстуры переведены в WebP с сохранением исходного размера 1774 × 887 пикселей. В каждом запросе за общей частью идёт новая строка и описание соответствующей текстуры.

## Общая часть запроса

Use case: photorealistic-natural. A single seamless Web photo sprite atlas like a production-ready background texture for a nature app. Output wide landscape 2:1, ideally 2048×1024, exact regular 2 by 2 grid. Four equal-wide landscape photos fill the four quadrants edge to edge, precisely divided at 50% x and 50% y, no padding, no gutters, no borders or separators, no frames. Each tile has a complete self-contained composition in horizontal 2:1, beautiful even when displayed at small scale. Fresh high-end travel photography on a full frame camera. Natural detail, richly layered foreground and atmospheric depth, subtle film color, clean atmospheric light. In each quadrant keep the left third slightly darker and simple for a future app label, put the main point of interest close to the horizontal center and the horizon around mid-height, and allow the edges to crop slightly. No humans, no animals, no typography, logos or watermarks, no illustration or painterly texture.

## `assets/sunlit-trails.webp`

Four distinct sunlit landscapes. TOP LEFT a dreamy grassy slope of dense pale daisies and small yellow wildflowers looking out into a rolling spring meadow, lone oak and blue hill silhouettes, glowing golden backlight and a few soft foreground daisies. TOP RIGHT a spectacular real turquoise blue tropical lagoon viewed from a secluded white sand cove, green palm fronds at the left edge, two steep karst sea stacks rising from clear shallows at center and a tiny line of foamy surf, sunny midday. BOTTOM LEFT a Provence vineyard with curving rows of lush grapevines descending into golden Tuscany hills, a little farmhouse and tall thin cypresses on a hill in the middle distance, end-of-summer sunset. BOTTOM RIGHT a sunlit glade amongst huge redwood trunks with soft rays of sunlight piercing early morning fog, moss and ferns and a winding forest path leading to a clearing. Distinct compositions, natural high-fidelity editorial photographs.

## `assets/quiet-waters.webp`

Four distinct still waters. TOP LEFT a long-exposure view of a beautiful secluded waterfall cascading over rich green mossy basalt in a temperate rainforest into a deep jade pool, round wet boulders and emerald ferns. TOP RIGHT the calm blue rippling bay of a small Mediterranean Greek fishing port, pastel cream and white houses and blue shutters climbing a steep slope, one elegant white sailboat anchored at the center, late apricot sun, beautiful reflections. BOTTOM LEFT a Japanese pond after rain, floating green lily pads and several large delicate pale pink lotus flowers, one large flower in crisp focus near the center, dark green water and golden bokeh in the distance, close low perspective. BOTTOM RIGHT a dazzling frozen Lake Baikal landscape with exceptionally clear deep blue ice and milky white cracks leading toward a single natural rock outcrop in the middle, glowing pink and lavender winter sunrise sky. No figures or birds.

## `assets/afterglow.webp`

Four distinct and evocative landscapes at golden hour, dusk and night. TOP LEFT enchanted desert landscape at dusk, Monument Valley monumental ochre sandstone mesas in warm rose and orange haze and sagebrush, peach sky, open foreground. TOP RIGHT peaceful sloping green southern seashore cliff far above blue waves, slim white lighthouse with red cap glowing in the center against an apricot and pale lavender sky, sea birds absent. BOTTOM LEFT a breathtakingly real astrophotograph of the Milky Way arch and its smoky star clouds above layers of alpine silhouettes and dark pine trees at night, deep indigo and subtle violet warmth, clear central band of stars, no buildings. BOTTOM RIGHT cozy rainy evening on an empty old European cobblestone street winding away between houses with glowing amber window lights and traditional street lamps. Warm reflections in wet cobbles, quiet blue hour, intimate atmosphere, signs and lettering completely absent, no pedestrians or vehicles. All four beautifully resolved even at thumbnail size.

# Рисованные пейзажи PetCare

Для «Базовых» и «Пейзажей» использован встроенный ImageGen. В первых четырёх файлах по четыре сцены на сетке 2 × 2, размер файла в пикселях 1774 × 887. К общей части запроса через перевод строки добавлен текст для каждого файла. Для «Гор» и «Моря» использован отдельный запрос и сетка 1 × 2 размером 1254 × 1254. Все текстуры сохранены в WebP в исходном разрешении. Движущиеся детали вынесены в SVG и CSS приложения.

## Общая часть для сеток 2 × 2

Use case: illustration-story. A single professional sprite atlas for a cozy mobile app, aspect ratio 2:1, ideally 2048 x 1024. Exactly four distinct wide landscape paintings in a precise edge-to-edge 2 by 2 grid. Split at exactly 50% x and 50% y, all four equal size, no border lines, no dividers, no margins, no gutters, absolutely no writing, logos, frames, or interface. Each tile is a self-contained wide 2:1 panoramic vista.
Art direction across all four: exceptionally beautiful hand-painted animated feature environment art, soft gouache broken color over fine paper grain, finely observed landscape shapes, glowing light, crisp silhouette design and evocative depth with receding layers of mist, believable scale. Lush, natural colors, sophisticated and peaceful, not childish, not vector clipart, not photoreal. Art fills each panel all the way to the edges. Place each main focal point at x 54%, y 36% of its own panel, in the top middle. Left third gently shaded by foreground framing vegetation or rocks for a future app label. Keep the right quarter uncluttered for a pet to be added later. Important: no people, no animals, no birds, no text, no characters.

## `assets/valley-hours.webp`

Four subtly distinct views of the same inviting Alpine lake park in different lights. The horizon is halfway down each painting with reflections on a lake just below the center, with layered distant mountain peaks and pine trees. Near edge: a gently curved grassy bank with detailed meadow wildflowers. No houses or boats.
Upper left: SUNRISE, a misty morning of apricot gold light on distant mountain peaks, peach sky, low rising sun reflected in a silky golden lake, green hills and dew-covered daisies.
Upper right: DAYLIGHT, a fresh blue sky with sculpted puffy white clouds and distant snow-capped Alps, deep turquoise rippling lake, lush green grass and vibrant little yellow buttercups in sunlight.
Lower left: SUNSET, glorious tangerine sun just above the horizon under long wisps of radiant coral and violet clouds, warm golden reflection stretching down over violet rippling water, tiny summer flowers on the near grassy bank.
Lower right: NIGHT, an enchanted velvety deep blue night with bright slim crescent moon at the top center and a few bright stars, silvery blue moonlight reflected in the lake, dark pines, little glowing fireflies over the meadow.

## `assets/far-horizons.webp`

Four different elegant travel scenes.
Top left: A breathtaking Norwegian fjord, bright blue day, sheer snow-capped mountains, dark evergreens, tiny traditional red wooden boathouses with white trim at the center on the opposite shore. Northern clouds and cool turquoise water with a glassy reflection below the middle. No boats.
Top right: French Provence. Graceful curving rows of vibrant periwinkle lavender in bloom converging toward a tiny sunlit ochre stone farmhouse with a terracotta roof and three dark slender cypresses on a hill in the middle distance, honey peach sunset bleeding into lilac.
Bottom left: Peaceful bamboo grove. Tall bamboo stalks frame a mossy Japanese garden, transparent jade green layers with sun shafts falling on a small graceful vermilion red arched footbridge at the center, a reflecting pond with lily pads below it.
Bottom right: Sahara. Sculptural rolling red orange sand dunes sweeping to a glowing vanilla sun in the top middle, long violet shadows on the sand, one silhouetted small palm grove left of center, peach sky with delicate thin clouds. No caravans.

## `assets/seasons-painted.webp`

Four different places, seasonal travel.
Upper left: In spring the pink sakura blossoms arch over a pristine Japanese lake, flowering natural boughs, a little traditional vermilion torii gate rising out of the water in the center, Mount Fuji pale and distant against peach skies, soft reflections.
Upper right: Summer rolling hills in the countryside with a sunny little winding trail towards distant mountains and a tiny red-roofed village punctuated by thin cypresses. A few wildflowers. Low horizon around 63 percent. Spacious luminous blue sky with scattered white clouds, plenty of clear blue in the top middle for animated balloons to be added later. No balloons in this image.
Lower left: A radiant autumn birch forest. A winding park path of vivid fallen maple leaves leading from the lower center into luminous amber sunlight shining between white trunks, rich copper and gold foliage and distant hills revealed beyond the path.
Lower right: A cozy little timber cabin with steep snow-covered roof, a chimney with no smoke, warmly lit golden windows, placed centrally in a snowy forest clearing at blue hour. A little path through the snow and snow-laden spruces framing the edges. Bright moon, pale peach horizon, periwinkle snow shadows.

## `assets/worlds-at-dusk.webp`

Four different scenes, each with a richly atmospheric sky.
Upper left: African savanna at orange sunset, single elegant flat-topped acacia tree silhouetted just left of the center with a large circular yellow setting sun behind it. Layers of warm ochre mountains and golden grass. No animals.
Upper right: A cinematic twilight city skyline, graceful suspension bridge across the middle with slender cables, skyscrapers with hundreds of warm glowing windows in the distance, a full apricot moon centered above the bridge, jewel-toned indigo silhouettes, dark river in foreground with vibrant warm reflections.
Lower left: Northern lights. Magnificent undulating aurora borealis of jade turquoise and amethyst in the blue night sky of a serene mountain lake with snowy peaks on the far shore and dark pine trees near the edges. Vibrant reflections in the dark lake.
Lower right: The view FROM a moon looking out into a huge luminous violet and blue nebula, scattered stars, beautiful deep indigo open space in the upper two thirds, moon surface with a few craters and lavender rocky outcrops in the lower third. NO PLANETS or moons visible in the sky in this panel, leave room for a planet to be added later. No vehicles.

## `assets/coast-and-summit.webp`

Use case: illustration-story. A single SQUARE 1:1 background atlas for a cozy mobile app, precisely TWO landscape paintings, arranged vertically. Top half is one wide 2:1 vista; bottom half a different wide 2:1 vista. Exact horizontal split through the very center. Art goes edge to edge, NO GAPS, NO BORDERS or lines of separation. No letters, no text, no humans, no animals, no boats of any kind, no birds, no graphics.
Art direction across both: exceptionally beautiful hand-painted animated feature environment art, soft gouache brushwork with luminous light, harmonious natural colors, finely observed landscape shapes, crisp silhouette design and evocative depth with receding layers of mist, believable scale. Lush, natural colors, sophisticated and peaceful, not childish, not vector clipart, not photoreal. Keep each panel's left third in gentle shade for an app label which will be added later. Visual focal point exactly at the middle of each painting.
Upper half: a dramatic snowy mountain adventure. A beautiful white alpine pyramid peak in warm pink sunrise light centered high above layers of jagged snowy peaks and a tiny teal glacier lake. Above it a majestic pastel sky from powder blue to apricot, below it deep evergreen trees, a few crimson alpine flowers, distant golden lit slopes with long shadows. The uppermost peak is situated at 22 percent down its own panel. No houses.
Lower half: a very different view. A perfect seaside hideaway on the coast at sunset, sky glowing apricot with an ivory sun just left of center, turquoise ocean with small shimmering waves, blush clouds. A small elegant red and white striped coastal lighthouse on rocky headland in the central area just a little to the right of center. Leave open water in the center foreground for a small sailboat which the app will add later; horizon 47 percent down this half, the shore at 82 percent. Bottom edge of the painting framed by a little curve of sandy beach with sea grasses. No boats.
