/* ==========================================================
   BG Specialty Coffee — app
   Routes:  /                           home
            /city/sofia/                city page
            /city/sofia/<cafe-slug>/    city page with that café open
   Every route also exists as a pre-rendered page (tools/build.js),
   so links work without JavaScript and search engines can index them.
   Café data lives in data.js (cafesData); URL logic in shared.js.
   ========================================================== */

(() => {
    'use strict';

    // ---------- Config ----------

    const {
        SITE_URL, CITY_NAMES_BG, HOURS_UNKNOWN, pageTitle,
        indexCafes, cityPath, cafePath, cityImage, optimisedImage, originalImage
    } = window.BGShared;
    const FEATURED = new Set(window.BGShared.FEATURED);

    const BG_CENTER = [42.75, 25.3];
    const BG_ZOOM = 7;

    const LEAFLET = {
        css: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
        cssSri: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',
        js: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
        jsSri: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
    };

    // OpenStreetMap's own tiles: no API key. Dark mode is a CSS filter (style.css).
    const TILES = {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    };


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
            'copy-link': 'Copy link',
            'copied': 'Link copied',
            'copy-failed': 'Couldn’t copy. Copy the address from the address bar.',
            'map-failed': 'The map couldn’t load. Check your connection and reload the page.',
            'close': 'Close',
            'quote-home': 'Life is too demanding for mediocre coffee.',
            'quote-city': 'Coffee is simple. Excellence is not.',
            'suggest': 'Know a café we missed? Suggest it on GitHub.',
            'map-credit': 'Map data © OpenStreetMap contributors'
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
            'copy-link': 'Копирай връзката',
            'copied': 'Връзката е копирана',
            'copy-failed': 'Не успяхме да копираме. Копирай адреса от адресната лента.',
            'map-failed': 'Картата не се зареди. Провери връзката и презареди страницата.',
            'close': 'Затвори',
            'quote-home': 'Животът е твърде взискателен за посредствено кафе.',
            'quote-city': 'Кафето е просто. Съвършенството не е.',
            'suggest': 'Знаеш кафене, което липсва? Предложи го в GitHub.',
            'map-credit': 'Картни данни © сътрудниците на OpenStreetMap'
        }
    };

    // ---------- Helpers ----------

    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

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


    const normalise = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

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
        state.cafes = indexCafes(cafesData);
    }

    const findCafe = (cityKey, slug) =>
        state.cafes.find((c) => c.cityKey === cityKey && c.slug === slug) || null;

    const cafeHref = cafePath;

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

    function addTiles(L, map) {
        L.tileLayer(TILES.url, {
            attribution: TILES.attribution,
            maxZoom: 19
        }).addTo(map);
    }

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

    function showMapError(el) {
        if (el.querySelector('.map-error')) return;
        const p = document.createElement('p');
        p.className = 'map-error';
        p.textContent = t('map-failed');
        el.appendChild(p);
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
        }).catch(() => showMapError(el));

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
        }).catch(() => showMapError($('#cityMap')));
    }

    // ---------- Rendering ----------

    function cafeCardHtml(cafe, showCity) {
        const city = cafesData[cafe.cityKey];
        return `
            <a class="cafe-card" href="${cafeHref(cafe)}" data-app-link>
                <div class="cafe-card-media">
                    <img src="${escapeHtml(optimisedImage(cafe.image))}" data-fallback="${escapeHtml(originalImage(cafe.image))}" alt="${escapeHtml(cafe.name)}"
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
            <a class="city-tile${FEATURED.has(key) ? ' city-tile--feature' : ''}" href="${cityPath(key)}" data-city="${key}" data-app-link>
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
        const { cityKey, cafeSlug } = parsePath();
        let title;
        if (state.view === 'city' && cafesData[cityKey]) {
            const cityCafes = state.cafes.filter((c) => c.cityKey === cityKey);
            const cafe = cafeSlug ? findCafe(cityKey, cafeSlug) : null;
            title = pageTitle({ lang: state.lang, city: cityLabel(cafesData[cityKey]), cafes: cityCafes, cafe });
        } else {
            title = pageTitle({ lang: state.lang, total: state.cafes.length });
        }
        document.title = title;

        // Keep the canonical URL in step with in-app navigation
        const canonical = document.querySelector('link[rel="canonical"]');
        if (canonical) canonical.href = SITE_URL + location.pathname;
    }

    // ---------- Café sheet ----------

    const sheet = $('#cafeSheet');

    function fillSheet(cafe) {
        const city = cafesData[cafe.cityKey];
        const { lat, lng } = cafe.coords;

        const img = $('#sheetImg');
        img.dataset.fallback = originalImage(cafe.image);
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

    let closeTimer = 0;

    function finishClose() {
        clearTimeout(closeTimer);
        sheet.removeEventListener('animationend', onCloseAnimationEnd);
        sheet.classList.remove('is-closing');
        if (sheet.open) sheet.close();
    }

    function onCloseAnimationEnd(e) {
        if (e.target === sheet) finishClose();
    }

    function openSheet(cafe) {
        // Opening while the previous close animation runs: cancel that close
        if (sheet.classList.contains('is-closing')) {
            clearTimeout(closeTimer);
            sheet.removeEventListener('animationend', onCloseAnimationEnd);
            sheet.classList.remove('is-closing');
        }
        fillSheet(cafe);
        resetShareButton();
        if (!sheet.open) {
            sheet.showModal();
            sheet.scrollTop = 0;
        }
    }

    function closeSheetUi() {
        if (!sheet.open || sheet.classList.contains('is-closing')) return;
        if (reducedMotion.matches) { finishClose(); return; }
        sheet.classList.add('is-closing');
        sheet.addEventListener('animationend', onCloseAnimationEnd);
        closeTimer = setTimeout(finishClose, 400); // in case animationend never fires
    }

    // Closing the sheet = going back to the city route
    function dismissSheet() {
        if (state.sheetFromApp) {
            history.back();
        } else {
            history.replaceState(null, '', cityPath(state.cityKey));
            route();
        }
    }

    sheet.addEventListener('cancel', (e) => { e.preventDefault(); dismissSheet(); });
    sheet.addEventListener('click', (e) => { if (e.target === sheet) dismissSheet(); });
    $('#sheetClose').addEventListener('click', dismissSheet);

    // ---------- Share ----------

    // Phones and tablets get the system share sheet; desktops copy the link,
    // which is what people expect there (and works in every browser).
    const usesShareSheet = () =>
        typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

    const shareBtn = $('#sheetShare');
    let shareTimer = 0;

    function resetShareButton() {
        clearTimeout(shareTimer);
        shareBtn.textContent = t(usesShareSheet() ? 'share' : 'copy-link');
        shareBtn.classList.remove('is-done');
        $('#sheetStatus').textContent = '';
    }

    function confirmShare(message, ok) {
        shareBtn.textContent = ok ? t('copied') : t('copy-link');
        shareBtn.classList.toggle('is-done', ok);
        $('#sheetStatus').textContent = message;   // announced by screen readers
        clearTimeout(shareTimer);
        shareTimer = setTimeout(resetShareButton, ok ? 2200 : 5000);
    }

    async function copyText(text) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Older browsers / denied permission. The textarea has to live inside
            // the open dialog: everything outside a modal dialog is inert.
            const area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.className = 'sr-only';
            sheet.appendChild(area);
            area.select();
            let ok = false;
            try { ok = document.execCommand('copy'); } catch { ok = false; }
            area.remove();
            return ok;
        }
    }

    shareBtn.addEventListener('click', async () => {
        const url = location.origin + location.pathname;
        const data = { title: $('#sheetName').textContent, text: $('#sheetCity').textContent, url };

        if (usesShareSheet() && (!navigator.canShare || navigator.canShare(data))) {
            try {
                await navigator.share(data);
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') return; // closed the share sheet
                // Otherwise fall through and copy the link instead
            }
        }

        const ok = await copyText(url);
        confirmShare(t(ok ? 'copied' : 'copy-failed'), ok);
    });

    // ---------- Routing ----------

    function parsePath(pathname = location.pathname) {
        let decoded = pathname;
        try { decoded = decodeURIComponent(pathname); } catch { /* malformed %-escape: use as is */ }
        const parts = decoded.split('/').filter(Boolean);
        if (parts[0] === 'city' && cafesData[parts[1]]) {
            return { view: 'city', cityKey: parts[1], cafeSlug: parts[2] || null };
        }
        return { view: 'home', cityKey: null, cafeSlug: null };
    }

    function navigate(path, fromApp) {
        const target = parsePath(path);
        state.sheetFromApp = Boolean(fromApp) && target.cafeSlug !== null;
        if (location.pathname !== path) history.pushState(null, '', path);
        route();
    }

    // Old links used hashes (#/city/sofia/3): move them to the real URL
    function migrateLegacyHash() {
        const m = location.hash.match(/^#\/city\/([^/]+)(?:\/(\d+))?/);
        if (!m || !cafesData[m[1]]) return;
        const cafe = m[2] !== undefined
            ? state.cafes.find((c) => c.cityKey === m[1] && c.index === Number(m[2]))
            : null;
        history.replaceState(null, '', cafe ? cafePath(cafe) : cityPath(m[1]));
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
        const next = parsePath();
        const viewChanges = next.view !== state.view || next.cityKey !== state.cityKey;
        const firstRender = state.view === null;

        // A café sheet only makes sense on its city page
        if (next.cafeSlug === null) closeSheetUi();

        // Runs once the new view is in the DOM (after a view transition's update)
        const afterViewChange = () => {
            if (next.cafeSlug !== null) {
                const cafe = findCafe(next.cityKey, next.cafeSlug);
                if (cafe) openSheet(cafe);
                else history.replaceState(null, '', cityPath(next.cityKey));
            }
            updateTitle();
            if (viewChanges && !firstRender && next.cafeSlug === null) moveFocus(next);
        };

        if (!viewChanges) { afterViewChange(); return; }

        const fromKey = state.cityKey;
        const tile = (key) => key && $(`.city-tile[data-city="${key}"] img`);
        const canAnimate = document.startViewTransition && !reducedMotion.matches && !firstRender;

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
            vt.updateCallbackDone.then(afterViewChange, afterViewChange);
            vt.finished.finally(() => {
                $$('.city-tile img').forEach((img) => { img.style.viewTransitionName = ''; });
                $('#cityHeroImg').style.viewTransitionName = '';
            });
        } else {
            setView(next);
            if (!firstRender && !reducedMotion.matches) {
                const view = next.view === 'city' ? $('#cityView') : $('#homeView');
                view.classList.remove('is-entering');
                void view.offsetWidth;
                view.classList.add('is-entering');
            }
            afterViewChange();
        }
    }

    // After in-app navigation, put keyboard focus somewhere sensible:
    // the city heading, or back on the tile of the city you came from.
    let lastCityKey = null;
    function moveFocus(next) {
        if (next.view === 'city') {
            lastCityKey = next.cityKey;
            $('#cityName').focus({ preventScroll: true });
        } else {
            const back = lastCityKey && $(`.city-tile[data-city="${lastCityKey}"]`);
            if (back) back.focus({ preventScroll: true });
        }
    }

    // In-app links: remember that the sheet was opened from inside the app,
    // so closing it can step back in history instead of stacking entries.
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[data-app-link]');
        if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const href = link.getAttribute('href');
        if (!href || !href.startsWith('/')) return;
        e.preventDefault();
        navigate(href, true);
    });

    window.addEventListener('popstate', () => {
        state.sheetFromApp = false;
        route();
    });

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
            const { cityKey, cafeSlug } = parsePath();
            const cafe = findCafe(cityKey, cafeSlug);
            if (cafe) fillSheet(cafe);
            resetShareButton();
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
        if (typeof cafesData === 'undefined' || !window.BGShared) return;
        buildIndex();
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        migrateLegacyHash();

        // A pre-rendered café page ships its sheet open (non-modal) so the
        // details are in the HTML; reopen it as a proper modal.
        if (sheet.open) sheet.close();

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
