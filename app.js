/* ==========================================================
   BG Specialty Coffee — app
   Hash routes:  #/            home
                 #/city/sofia  city page
                 #/city/sofia/3  city page with café #3 open
   Café data lives in data.js (cafesData).
   ========================================================== */

(() => {
    'use strict';

    // ---------- Config ----------

    const BG_CENTER = [42.75, 25.3];
    const BG_ZOOM = 7;

    const LEAFLET = {
        css: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
        cssSri: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',
        js: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
        jsSri: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
    };

    const TILES = {
        light: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
    };

    // City key -> image file name (without extension) in images/opt/cities[-sm]/
    const CITY_IMAGES = {
        sofia: 'sofia',
        plovdiv: 'plovdiv',
        varna: 'varna',
        burgas: 'burgas',
        bansko: 'bansko',
        starazagora: 'stara-zagora',
        ruse: 'ruse',
        velikotarnovo: 'veliko-tarnovo',
        pleven: 'pleven',
        gabrovo: 'gabrovo',
        vratza: 'vratza',
        blagoevgrad: 'blagoevgrad',
        gotsedelchev: 'gotse-delchev'
    };

    // Cities shown as wide tiles on large screens
    const FEATURED = new Set(['sofia', 'plovdiv']);

    const HOURS_UNKNOWN = 'To be announced';

    // ---------- Translations ----------

    const I18N = {
        en: {
            'skip': 'Skip to content',
            'brand': 'BG Specialty Coffee',
            'all-cities': 'All cities',
            'hero-1': 'Good coffee,',
            'hero-2': 'all over Bulgaria.',
            'hero-sub': '<strong>{cafes} specialty cafés</strong> in {cities} cities, hand-picked and on one map.',
            'show-all': 'Show all',
            'explore': 'Explore by city',
            'search': 'Search cafés, streets or cities',
            'no-results': 'No cafés match “{q}”. Try a street name or a city.',
            'cafe-one': 'specialty café',
            'cafe-many': 'specialty cafés',
            'cafes-in': 'Cafés in {city}',
            'address': 'Address',
            'hours': 'Hours',
            'directions': 'Get directions',
            'apple-maps': 'Open in Apple Maps',
            'share': 'Share',
            'copied': 'Link copied',
            'close': 'Close',
            'quote-home': 'Life is too demanding for mediocre coffee.',
            'quote-city': 'Coffee is simple. Excellence is not.',
            'suggest': 'Know a café we missed? Suggest it on GitHub.',
            'map-credit': 'Map data © OpenStreetMap contributors, tiles © CARTO',
            'title-home': 'Bulgarian Specialty Cafés',
            'title-city': 'Specialty cafés in {city} · BG Specialty Coffee'
        },
        bg: {
            'skip': 'Към съдържанието',
            'brand': 'Спешълти кафе БГ',
            'all-cities': 'Всички градове',
            'hero-1': 'Хубаво кафе,',
            'hero-2': 'из цяла България.',
            'hero-sub': '<strong>{cafes} спешълти кафенета</strong> в {cities} града, подбрани и събрани на една карта.',
            'show-all': 'Покажи всички',
            'explore': 'Разгледай по град',
            'search': 'Търси кафене, улица или град',
            'no-results': 'Няма кафенета за „{q}“. Опитай с име на улица или град.',
            'cafe-one': 'спешълти кафене',
            'cafe-many': 'спешълти кафенета',
            'cafes-in': 'Кафенета в {city}',
            'address': 'Адрес',
            'hours': 'Работно време',
            'directions': 'Упътване',
            'apple-maps': 'Отвори в Apple Maps',
            'share': 'Сподели',
            'copied': 'Връзката е копирана',
            'close': 'Затвори',
            'quote-home': 'Животът е твърде взискателен за посредствено кафе.',
            'quote-city': 'Кафето е просто. Съвършенството не е.',
            'suggest': 'Знаеш кафене, което липсва? Предложи го в GitHub.',
            'map-credit': 'Картни данни © OpenStreetMap, карти © CARTO',
            'title-home': 'Спешълти кафенета в България',
            'title-city': 'Спешълти кафенета в {city} · Спешълти кафе БГ'
        }
    };

    const CITY_NAMES_BG = {
        'Sofia': 'София',
        'Plovdiv': 'Пловдив',
        'Varna': 'Варна',
        'Burgas': 'Бургас',
        'Bansko': 'Банско',
        'Stara Zagora': 'Стара Загора',
        'Ruse': 'Русе',
        'Veliko Tarnovo': 'Велико Търново',
        'Pleven': 'Плевен',
        'Gabrovo': 'Габрово',
        'Vratza': 'Враца',
        'Blagoevgrad': 'Благоевград',
        'Gotse Delchev': 'Гоце Делчев'
    };

    // ---------- Helpers ----------

    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const darkScheme = window.matchMedia('(prefers-color-scheme: dark)');

    const storage = {
        get(key) { try { return localStorage.getItem(key); } catch { return null; } },
        set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode */ } }
    };

    function t(key, vars) {
        let str = (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
        if (vars) {
            for (const [k, v] of Object.entries(vars)) str = str.replace(`{${k}}`, v);
        }
        return str;
    }

    const cityLabel = (city) => (state.lang === 'bg' && CITY_NAMES_BG[city.name]) || city.name;

    const countLabel = (n) => `${n} ${t(n === 1 ? 'cafe-one' : 'cafe-many')}`;

    // 'images/sofia/x.jpg' -> 'images/opt/sofia/x.webp' (optimised copy)
    const optimisedImage = (path) =>
        path ? path.replace(/^images\/(.+)\.(jpe?g|png|webp)$/i, 'images/opt/$1.webp') : '';

    const cityImage = (key, small) =>
        CITY_IMAGES[key] ? `images/opt/${small ? 'cities-sm' : 'cities'}/${CITY_IMAGES[key]}.webp` : '';

    const normalise = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

    // ---------- State ----------

    const state = {
        lang: 'en',
        view: null,          // 'home' | 'city'
        cityKey: null,
        homeScroll: 0,
        sheetFromApp: false,
        cafes: []            // flat list: { ...cafe, cityKey, index }
    };

    // ---------- Data ----------

    function buildIndex() {
        state.cafes = [];
        for (const [cityKey, city] of Object.entries(cafesData)) {
            city.cafes.forEach((cafe, index) => {
                state.cafes.push({ ...cafe, cityKey, index });
            });
        }
    }

    const findCafe = (cityKey, index) =>
        state.cafes.find((c) => c.cityKey === cityKey && c.index === index) || null;

    const cafeHref = (cafe) => `#/city/${cafe.cityKey}/${cafe.index}`;

    // ---------- Leaflet (loaded on demand) ----------

    let leafletPromise = null;

    function loadLeaflet() {
        if (window.L) return Promise.resolve(window.L);
        if (leafletPromise) return leafletPromise;

        leafletPromise = new Promise((resolve, reject) => {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = LEAFLET.css;
            link.integrity = LEAFLET.cssSri;
            link.crossOrigin = '';
            document.head.appendChild(link);

            const script = document.createElement('script');
            script.src = LEAFLET.js;
            script.integrity = LEAFLET.jsSri;
            script.crossOrigin = '';
            script.onload = () => resolve(window.L);
            script.onerror = () => { leafletPromise = null; reject(new Error('Leaflet failed to load')); };
            document.head.appendChild(script);
        });
        return leafletPromise;
    }

    const tileLayers = new Set();

    function addTiles(L, map) {
        const layer = L.tileLayer(darkScheme.matches ? TILES.dark : TILES.light, {
            attribution: TILES.attribution,
            subdomains: 'abcd',
            maxZoom: 19,
            detectRetina: false
        }).addTo(map);
        tileLayers.add(layer);
        map.on('unload', () => tileLayers.delete(layer));
    }

    darkScheme.addEventListener('change', () => {
        tileLayers.forEach((layer) => layer.setUrl(darkScheme.matches ? TILES.dark : TILES.light));
    });

    function addPin(L, map, cafe) {
        const icon = L.divIcon({
            className: 'pin-wrap',
            html: '<span class="pin"></span>',
            iconSize: [22, 22],
            iconAnchor: [11, 11]
        });
        const marker = L.marker([cafe.coords.lat, cafe.coords.lng], {
            icon,
            title: cafe.name,
            alt: cafe.name,
            riseOnHover: true,
            keyboard: true
        }).addTo(map);

        marker.bindTooltip(escapeHtml(cafe.name), {
            direction: 'top',
            offset: [0, -10],
            className: 'pin-tip'
        });
        marker.on('click', () => navigate(cafeHref(cafe), true));
        return marker;
    }

    function createMap(L, el) {
        const map = L.map(el, {
            zoomControl: true,
            scrollWheelZoom: false,     // don't hijack page scrolling
            attributionControl: true,
            zoomSnap: 0.25
        });
        map.attributionControl.setPrefix(false);
        // Enable wheel zoom only once the person clicks into the map
        map.on('focus click', () => map.scrollWheelZoom.enable());
        map.on('blur mouseout', () => map.scrollWheelZoom.disable());
        addTiles(L, map);
        return map;
    }

    // Main map: created when it nears the viewport
    let mainMap = null;

    function initMainMap() {
        const el = $('#mainMap');
        const start = () => loadLeaflet().then((L) => {
            if (mainMap) return;
            mainMap = createMap(L, el);
            mainMap.setView(BG_CENTER, BG_ZOOM);
            state.cafes.forEach((cafe) => addPin(L, mainMap, cafe));
        }).catch(console.error);

        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver((entries) => {
                if (entries.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
            }, { rootMargin: '400px 0px' });
            io.observe(el);
        } else {
            start();
        }
    }

    // City map: rebuilt for each city
    let cityMap = null;

    function fitCity(map, city) {
        if (city.cafes.length > 1) {
            const L = window.L;
            const bounds = L.latLngBounds(city.cafes.map((c) => [c.coords.lat, c.coords.lng]));
            map.fitBounds(bounds, { padding: [56, 56], maxZoom: 16 });
        } else {
            map.setView([city.coords.lat, city.coords.lng], city.cafes.length ? 15 : 13);
        }
    }

    function initCityMap(cityKey) {
        const city = cafesData[cityKey];
        loadLeaflet().then((L) => {
            if (state.cityKey !== cityKey) return; // navigated away meanwhile
            if (cityMap) { cityMap.remove(); cityMap = null; }
            cityMap = createMap(L, $('#cityMap'));
            fitCity(cityMap, city);
            state.cafes.filter((c) => c.cityKey === cityKey).forEach((cafe) => addPin(L, cityMap, cafe));
        }).catch(console.error);
    }

    // ---------- Rendering ----------

    function cafeCardHtml(cafe, showCity) {
        const city = cafesData[cafe.cityKey];
        return `
            <a class="cafe-card" href="${cafeHref(cafe)}" data-app-link>
                <div class="cafe-card-media">
                    <img src="${escapeHtml(optimisedImage(cafe.image))}" data-fallback="${escapeHtml(cafe.image)}" alt="${escapeHtml(cafe.name)}"
                         loading="lazy" decoding="async" width="960" height="720">
                </div>
                <div class="cafe-card-body">
                    ${showCity ? `<p class="cafe-card-city">${escapeHtml(cityLabel(city))}</p>` : ''}
                    <h3 class="cafe-card-name">${escapeHtml(cafe.name)}</h3>
                    <p class="cafe-card-address">${escapeHtml(cafe.address)}</p>
                </div>
            </a>`;
    }

    function renderStaticText() {
        document.documentElement.lang = state.lang;
        $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
        $$('[data-i18n-placeholder]').forEach((el) => {
            el.placeholder = t(el.dataset.i18nPlaceholder);
            el.setAttribute('aria-label', el.placeholder);
        });
        $$('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));

        $('#heroSub').innerHTML = t('hero-sub', {
            cafes: state.cafes.length,
            cities: Object.keys(cafesData).length
        });

        const seg = $('.segmented');
        seg.dataset.active = state.lang;
        $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
    }

    function renderCityGrid() {
        const html = Object.entries(cafesData).map(([key, city]) => `
            <a class="city-tile${FEATURED.has(key) ? ' city-tile--feature' : ''}" href="#/city/${key}" data-city="${key}" data-app-link>
                <img src="${cityImage(key, !FEATURED.has(key))}" alt="" loading="lazy" decoding="async">
                <span class="city-tile-text">
                    <span class="city-tile-name">${escapeHtml(cityLabel(city))}</span>
                    <span class="city-tile-count">${countLabel(city.cafes.length)}</span>
                </span>
            </a>`).join('');
        $('#cityGrid').innerHTML = html;
    }

    function renderSearch() {
        const raw = $('#search').value.trim();
        const grid = $('#cityGrid');
        const results = $('#searchResults');

        if (!raw) {
            grid.hidden = false;
            results.hidden = true;
            results.innerHTML = '';
            return;
        }

        const q = normalise(raw);
        const matches = state.cafes.filter((cafe) => {
            const city = cafesData[cafe.cityKey];
            const haystack = normalise([cafe.name, cafe.address, city.name, CITY_NAMES_BG[city.name] || ''].join(' '));
            return haystack.includes(q);
        });

        grid.hidden = true;
        results.hidden = false;
        results.innerHTML = matches.length
            ? matches.map((c) => cafeCardHtml(c, true)).join('')
            : `<p class="empty">${escapeHtml(t('no-results', { q: raw }))}</p>`;
    }

    function renderCity(cityKey) {
        const city = cafesData[cityKey];
        const name = cityLabel(city);
        const img = $('#cityHeroImg');
        const src = cityImage(cityKey, false);
        if (img.getAttribute('src') !== src) img.src = src;

        $('#cityName').textContent = name;
        $('#cityCount').textContent = countLabel(city.cafes.length);
        $('#cityListTitle').textContent = t('cafes-in', { city: name });
        $('#cafeGrid').innerHTML = state.cafes
            .filter((c) => c.cityKey === cityKey)
            .map((c) => cafeCardHtml(c, false))
            .join('');
    }

    function updateTitle() {
        document.title = state.view === 'city'
            ? t('title-city', { city: cityLabel(cafesData[state.cityKey]) })
            : t('title-home');
    }

    // ---------- Café sheet ----------

    const sheet = $('#cafeSheet');

    function fillSheet(cafe) {
        const city = cafesData[cafe.cityKey];
        const { lat, lng } = cafe.coords;

        const img = $('#sheetImg');
        img.dataset.fallback = cafe.image;
        img.src = optimisedImage(cafe.image);
        img.alt = cafe.name;

        $('#sheetCity').textContent = cityLabel(city);
        $('#sheetName').textContent = cafe.name;
        $('#sheetAddress').textContent = cafe.address;

        const hoursKnown = cafe.hours && cafe.hours !== HOURS_UNKNOWN;
        $('#sheetHoursRow').hidden = !hoursKnown;
        $('#sheetHours').textContent = hoursKnown ? cafe.hours : '';

        $('#sheetDirections').href = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
        $('#sheetApple').href = `https://maps.apple.com/?daddr=${lat},${lng}&q=${encodeURIComponent(cafe.name)}`;
    }

    function openSheet(cafe) {
        fillSheet(cafe);
        if (!sheet.open) {
            sheet.classList.remove('is-closing');
            sheet.showModal();
            sheet.scrollTop = 0;
        }
    }

    function closeSheetUi() {
        if (!sheet.open) return;
        if (reducedMotion.matches) { sheet.close(); return; }
        sheet.classList.add('is-closing');
        const done = () => {
            sheet.classList.remove('is-closing');
            sheet.close();
        };
        sheet.addEventListener('animationend', done, { once: true });
        setTimeout(() => { if (sheet.classList.contains('is-closing')) done(); }, 400);
    }

    // Closing the sheet = going back to the city route
    function dismissSheet() {
        if (state.sheetFromApp) {
            history.back();
        } else {
            history.replaceState(null, '', `#/city/${state.cityKey}`);
            route();
        }
    }

    sheet.addEventListener('cancel', (e) => { e.preventDefault(); dismissSheet(); });
    sheet.addEventListener('click', (e) => { if (e.target === sheet) dismissSheet(); });
    $('#sheetClose').addEventListener('click', dismissSheet);

    $('#sheetShare').addEventListener('click', async () => {
        const url = location.href;
        const title = $('#sheetName').textContent;
        if (navigator.share) {
            try { await navigator.share({ title, url }); } catch { /* cancelled */ }
            return;
        }
        try {
            await navigator.clipboard.writeText(url);
            toast(t('copied'));
        } catch { /* clipboard blocked */ }
    });

    let toastTimer = 0;
    function toast(message) {
        const el = $('#toast');
        el.textContent = message;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2200);
    }

    // ---------- Routing ----------

    function parseHash() {
        const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
        if (parts[0] === 'city' && cafesData[parts[1]]) {
            const index = parts[2] !== undefined ? Number(parts[2]) : null;
            return { view: 'city', cityKey: parts[1], cafeIndex: Number.isInteger(index) ? index : null };
        }
        return { view: 'home', cityKey: null, cafeIndex: null };
    }

    function navigate(hash, fromApp) {
        state.sheetFromApp = Boolean(fromApp) && /\/\d+$/.test(hash);
        if (location.hash === hash) { route(); return; }
        location.hash = hash;
    }

    function setView(next) {
        const home = $('#homeView');
        const city = $('#cityView');

        if (next.view === 'city') {
            if (state.view === 'home') state.homeScroll = window.scrollY;
            state.view = 'city';
            state.cityKey = next.cityKey;
            renderCity(next.cityKey);
            home.hidden = true;
            city.hidden = false;
            document.body.classList.add('is-city');
            $('#navBack').hidden = false;
            window.scrollTo(0, 0);
            initCityMap(next.cityKey);
        } else {
            state.view = 'home';
            state.cityKey = null;
            city.hidden = true;
            home.hidden = false;
            document.body.classList.remove('is-city');
            $('#navBack').hidden = true;
            if (cityMap) { cityMap.remove(); cityMap = null; }
            window.scrollTo(0, state.homeScroll);
            if (mainMap) mainMap.invalidateSize();
        }
        updateTitle();
    }

    function route() {
        const next = parseHash();
        const viewChanges = next.view !== state.view || next.cityKey !== state.cityKey;

        // A café sheet only makes sense on its city page
        if (next.cafeIndex === null) closeSheetUi();

        if (viewChanges) {
            const fromKey = state.cityKey;
            const tile = (key) => key && $(`.city-tile[data-city="${key}"] img`);
            const canAnimate = document.startViewTransition && !reducedMotion.matches && state.view !== null;

            if (canAnimate) {
                // Morph the tapped city tile into the city hero, and back again
                const outgoing = next.view === 'city' ? tile(next.cityKey) : null;
                if (outgoing) outgoing.style.viewTransitionName = 'city-hero';

                const vt = document.startViewTransition(() => {
                    if (outgoing) outgoing.style.viewTransitionName = '';
                    setView(next);
                    if (next.view === 'home') {
                        const incoming = tile(fromKey);
                        if (incoming) incoming.style.viewTransitionName = 'city-hero';
                        $('#cityHeroImg').style.viewTransitionName = 'none';
                    }
                });
                vt.finished.finally(() => {
                    $$('.city-tile img').forEach((img) => { img.style.viewTransitionName = ''; });
                    $('#cityHeroImg').style.viewTransitionName = '';
                });
            } else {
                setView(next);
                const view = next.view === 'city' ? $('#cityView') : $('#homeView');
                if (state.view !== null && !reducedMotion.matches) {
                    view.classList.remove('is-entering');
                    void view.offsetWidth;
                    view.classList.add('is-entering');
                }
            }
        }

        if (next.cafeIndex !== null) {
            const cafe = findCafe(next.cityKey, next.cafeIndex);
            if (cafe) openSheet(cafe);
            else history.replaceState(null, '', `#/city/${next.cityKey}`);
        }
    }

    // In-app links: remember that the sheet was opened from inside the app,
    // so closing it can step back in history instead of stacking entries.
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[data-app-link], .brand, .nav-back');
        if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        const href = link.getAttribute('href');
        if (!href || !href.startsWith('#')) return;
        e.preventDefault();
        navigate(href === '#/' && location.hash === '' ? '#/' : href, true);
    });

    window.addEventListener('hashchange', route);

    // If an optimised copy is missing (new photo not yet run through
    // tools/optimize-images.py), fall back to the original file once.
    document.addEventListener('error', (e) => {
        const img = e.target;
        if (!(img instanceof HTMLImageElement) || !img.dataset.fallback) return;
        const original = img.dataset.fallback;
        delete img.dataset.fallback;
        if (img.getAttribute('src') !== original) img.src = original;
    }, true);

    // ---------- Language ----------

    function setLanguage(lang) {
        if (!I18N[lang] || lang === state.lang) return;
        state.lang = lang;
        storage.set('lang', lang);
        renderAll();
        if (sheet.open) {
            const { cityKey, cafeIndex } = parseHash();
            const cafe = findCafe(cityKey, cafeIndex);
            if (cafe) fillSheet(cafe);
        }
    }

    $$('.segmented button').forEach((btn) => {
        btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
    });

    // ---------- Wiring ----------

    function renderAll() {
        renderStaticText();
        renderCityGrid();
        renderSearch();
        if (state.view === 'city') renderCity(state.cityKey);
        updateTitle();
    }

    let searchTimer = 0;
    $('#search').addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(renderSearch, 80);
    });

    $('#resetMainMap').addEventListener('click', () => {
        if (mainMap) mainMap.flyTo(BG_CENTER, BG_ZOOM, { duration: reducedMotion.matches ? 0 : 0.8 });
    });
    $('#resetCityMap').addEventListener('click', () => {
        if (cityMap && state.cityKey) fitCity(cityMap, cafesData[state.cityKey]);
    });

    function init() {
        if (typeof cafesData === 'undefined') return;
        buildIndex();

        const saved = storage.get('lang');
        state.lang = I18N[saved] ? saved
            : (navigator.language || '').toLowerCase().startsWith('bg') ? 'bg' : 'en';

        $('#year').textContent = new Date().getFullYear();
        renderAll();
        initMainMap();
        route();
    }

    init();
})();
