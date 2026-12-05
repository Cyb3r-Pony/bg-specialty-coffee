/* ==========================================================
   Shared by the browser (app.js) and the page builder
   (tools/build.js), so both always agree on café URLs.
   ========================================================== */

(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.BGShared = api;
})(typeof self !== 'undefined' ? self : this, () => {
    'use strict';

    const SITE_URL = 'https://bg-specialty-coffee.xyz';


    // City key -> image file name (without extension) in images/opt/cities[-sm]/
    const CITY_IMAGES = {
        sofia: 'sofia', plovdiv: 'plovdiv', varna: 'varna', burgas: 'burgas',
        bansko: 'bansko', starazagora: 'stara-zagora', ruse: 'ruse',
        velikotarnovo: 'veliko-tarnovo', pleven: 'pleven', gabrovo: 'gabrovo',
        vratza: 'vratza', blagoevgrad: 'blagoevgrad', gotsedelchev: 'gotse-delchev'
    };

    // Cities shown as wide tiles on large screens
    const FEATURED = ['sofia', 'plovdiv'];

    const CITY_NAMES_BG = {
        'Sofia': 'София', 'Plovdiv': 'Пловдив', 'Varna': 'Варна', 'Burgas': 'Бургас',
        'Bansko': 'Банско', 'Stara Zagora': 'Стара Загора', 'Ruse': 'Русе',
        'Veliko Tarnovo': 'Велико Търново', 'Pleven': 'Плевен', 'Gabrovo': 'Габрово',
        'Vratza': 'Враца', 'Blagoevgrad': 'Благоевград', 'Gotse Delchev': 'Гоце Делчев'
    };

    const cityImage = (key, small) =>
        CITY_IMAGES[key] ? `/images/opt/${small ? 'cities-sm' : 'cities'}/${CITY_IMAGES[key]}.webp` : '';

    const HOURS_UNKNOWN = 'To be announced';

    const CYRILLIC = {
        а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y',
        к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
        ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya', ё: 'yo'
    };

    function slugify(value) {
        return String(value)
            .toLowerCase()
            .replace(/[а-яё]/g, (c) => CYRILLIC[c] || '')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/['’`]/g, '')
            .replace(/&/g, ' and ')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'cafe';
    }

    /**
     * Flat list of cafés with a stable, unique slug per city:
     * the café name, plus the street when a chain has several branches,
     * plus the id as a last resort.
     */
    function indexCafes(cafesData) {
        const list = [];
        for (const [cityKey, city] of Object.entries(cafesData)) {
            const used = new Set();
            const byName = {};
            city.cafes.forEach((cafe) => {
                const s = slugify(cafe.name);
                byName[s] = (byName[s] || 0) + 1;
            });
            city.cafes.forEach((cafe, index) => {
                let slug = slugify(cafe.name);
                if (byName[slug] > 1) slug = `${slug}-${slugify(cafe.address)}`;
                if (used.has(slug)) slug = `${slug}-${cafe.id}`;
                used.add(slug);
                list.push({ ...cafe, cityKey, index, slug });
            });
        }
        return list;
    }


    const BRAND = { en: 'BG Specialty Coffee', bg: 'Спешълти кафе БГ' };

    /**
     * Page titles, used by tools/build.js (English, in the HTML) and by
     * app.js (after navigation or a language switch), so they always match.
     * The brand suffix is dropped when the title would be too long for
     * search results (~65 characters).
     */
    function pageTitle({ lang = 'en', total, city, cafes, cafe }) {
        const bg = lang === 'bg';
        let title;
        if (cafe) {
            title = bg
                ? `${cafe.name}, ${city}: спешълти кафе`
                : `${cafe.name}, ${city}: Specialty Coffee`;
        } else if (city) {
            const detail = cafes.length === 1 ? cafes[0].name : (bg ? `${cafes.length} кафенета` : `${cafes.length} Cafés`);
            title = bg ? `Спешълти кафе в ${city}: ${detail}` : `Specialty Coffee in ${city}: ${detail}`;
        } else {
            title = bg
                ? `Спешълти кафе в България: ${total} кафенета на една карта`
                : `Specialty Coffee in Bulgaria: ${total} Cafés on One Map`;
        }
        const full = `${title} | ${BRAND[bg ? 'bg' : 'en']}`;
        return full.length > 65 ? title : full;
    }

    const cityPath = (cityKey) => `/city/${cityKey}/`;
    const cafePath = (cafe) => `/city/${cafe.cityKey}/${cafe.slug}/`;

    // 'images/sofia/x.jpg' -> '/images/opt/sofia/x.webp' (optimised copy)
    const optimisedImage = (path) =>
        path ? '/' + path.replace(/^\/?images\/(.+)\.(jpe?g|png|webp)$/i, 'images/opt/$1.webp') : '';

    const originalImage = (path) => (path ? '/' + path.replace(/^\//, '') : '');

    return {
        SITE_URL, BRAND, CITY_IMAGES, FEATURED, CITY_NAMES_BG, HOURS_UNKNOWN, pageTitle,
        slugify, indexCafes, cityPath, cafePath, cityImage, optimisedImage, originalImage
    };
});
