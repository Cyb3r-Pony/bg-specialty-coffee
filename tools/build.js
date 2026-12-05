#!/usr/bin/env node
/* ==========================================================
   Builds the static, indexable pages from template.html + data.js.

   Run from the repo root after editing data.js or template.html:
       node tools/build.js

   Writes:
       index.html                         home
       city/<city>/index.html             one page per city
       city/<city>/<cafe>/index.html      one page per café
       404.html                           fallback (GitHub Pages)
       sitemap.xml
   ========================================================== */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const shared = require(path.join(ROOT, 'shared.js'));
const {
    SITE_URL, CITY_NAMES_BG, HOURS_UNKNOWN, FEATURED, pageTitle,
    indexCafes, cityPath, cafePath, cityImage, optimisedImage, originalImage
} = shared;

// ---------- Load data ----------

const dataSrc = fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8');
const sandbox = {};
vm.runInNewContext(`${dataSrc}\nthis.cafesData = cafesData;`, sandbox);
const cafesData = sandbox.cafesData;
const cafes = indexCafes(cafesData);
const cityKeys = Object.keys(cafesData);

const template = fs.readFileSync(path.join(ROOT, 'template.html'), 'utf8');

// Sitemap <lastmod>: when the content last changed (data or template),
// not the build time, so search engines can trust it.
const lastChanged = Math.max(...['data.js', 'template.html', 'shared.js']
    .map((f) => fs.statSync(path.join(ROOT, f)).mtimeMs));
const lastmod = new Date(lastChanged).toISOString().slice(0, 10);
const year = new Date().getFullYear();

const BRAND = 'BG Specialty Coffee';
const OG_DEFAULT = '/images/site-images/og-image.jpg';

// ---------- Helpers ----------

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

const abs = (p) => SITE_URL + p;
const countLabel = (n) => `${n} specialty café${n === 1 ? '' : 's'}`;
const cityBg = (city) => CITY_NAMES_BG[city.name] || city.name;
const listNames = (names) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
const clip = (text, max = 158) => text.length <= max ? text : text.slice(0, text.lastIndexOf(' ', max - 1)).replace(/[,;:]$/, '') + '…';
const directionsUrl = (c) => `https://www.google.com/maps/dir/?api=1&destination=${c.coords.lat},${c.coords.lng}`;
const appleMapsUrl = (c) => `https://maps.apple.com/?daddr=${c.coords.lat},${c.coords.lng}&q=${encodeURIComponent(c.name)}`;

function cafeSchema(cafe, withContext) {
    const city = cafesData[cafe.cityKey];
    return {
        ...(withContext ? { '@context': 'https://schema.org' } : {}),
        '@type': 'CafeOrCoffeeShop',
        '@id': abs(cafePath(cafe)) + '#cafe',
        name: cafe.name,
        url: abs(cafePath(cafe)),
        image: abs(optimisedImage(cafe.image)),
        servesCuisine: 'Specialty coffee',
        address: {
            '@type': 'PostalAddress',
            streetAddress: cafe.address,
            addressLocality: city.name,
            addressCountry: 'BG'
        },
        geo: { '@type': 'GeoCoordinates', latitude: cafe.coords.lat, longitude: cafe.coords.lng },
        hasMap: `https://www.google.com/maps/search/?api=1&query=${cafe.coords.lat},${cafe.coords.lng}`,
        ...(cafe.hours && cafe.hours !== HOURS_UNKNOWN ? { openingHours: cafe.hours } : {})
    };
}

function breadcrumbs(items) {
    return {
        '@type': 'BreadcrumbList',
        itemListElement: items.map(([name, url], i) => ({
            '@type': 'ListItem', position: i + 1, name, item: abs(url)
        }))
    };
}

function headHtml({ title, description, canonical, image, imageAlt, type = 'website', jsonLd, noindex }) {
    const json = JSON.stringify(jsonLd).replace(/</g, '\\u003c');
    const lines = [
        `<title>${esc(title)}</title>`,
        `<meta name="description" content="${esc(description)}">`,
        noindex
            ? '<meta name="robots" content="noindex">'
            : `<meta name="robots" content="index, follow, max-image-preview:large">`,
        canonical ? `<link rel="canonical" href="${esc(abs(canonical))}">` : '',
        `<meta property="og:site_name" content="${BRAND}">`,
        `<meta property="og:type" content="${type}">`,
        `<meta property="og:title" content="${esc(title)}">`,
        `<meta property="og:description" content="${esc(description)}">`,
        canonical ? `<meta property="og:url" content="${esc(abs(canonical))}">` : '',
        `<meta property="og:image" content="${esc(abs(image))}">`,
        `<meta property="og:image:alt" content="${esc(imageAlt)}">`,
        '<meta property="og:locale" content="en_US">',
        '<meta property="og:locale:alternate" content="bg_BG">',
        '<meta name="twitter:card" content="summary_large_image">',
        `<meta name="twitter:title" content="${esc(title)}">`,
        `<meta name="twitter:description" content="${esc(description)}">`,
        `<meta name="twitter:image" content="${esc(abs(image))}">`,
        `<script type="application/ld+json">${json}</script>`
    ];
    return lines.filter(Boolean).map((l) => `    ${l}`).join('\n');
}

// Same markup app.js renders, so the page doesn't shift when JS takes over
function cityTileHtml(key) {
    const city = cafesData[key];
    const featured = FEATURED.includes(key);
    return `
            <a class="city-tile${featured ? ' city-tile--feature' : ''}" href="${cityPath(key)}" data-city="${key}" data-app-link>
                <img src="${cityImage(key, !featured)}" alt="" loading="lazy" decoding="async">
                <span class="city-tile-text">
                    <span class="city-tile-name">${esc(city.name)}</span>
                    <span class="city-tile-count">${countLabel(city.cafes.length)}</span>
                </span>
            </a>`;
}

function cafeCardHtml(cafe) {
    return `
            <a class="cafe-card" href="${cafePath(cafe)}" data-app-link>
                <div class="cafe-card-media">
                    <img src="${esc(optimisedImage(cafe.image))}" data-fallback="${esc(originalImage(cafe.image))}" alt="${esc(cafe.name)}"
                         loading="lazy" decoding="async" width="960" height="720">
                </div>
                <div class="cafe-card-body">
                    <h3 class="cafe-card-name">${esc(cafe.name)}</h3>
                    <p class="cafe-card-address">${esc(cafe.address)}</p>
                </div>
            </a>`;
}

/**
 * Fill {{tokens}}. A token set to null removes the attribute that holds it
 * (e.g. src="{{sheetImg}}" disappears on pages without a café).
 */
function render(values) {
    let html = template;
    for (const [key, value] of Object.entries(values)) {
        if (value === null) {
            html = html.replace(new RegExp(` [a-z-]+="\\{\\{${key}\\}\\}"`, 'g'), '');
        }
        html = html.split(`{{${key}}}`).join(value ?? '');
    }
    const leftover = html.match(/\{\{\w+\}\}/);
    if (leftover) throw new Error(`Unfilled template token ${leftover[0]}`);
    return html.replace('<!DOCTYPE html>',
        '<!DOCTYPE html>\n<!-- Generated by tools/build.js from template.html. Edit the template or data.js, then run: node tools/build.js -->');
}

const EMPTY_CITY = {
    cityTag: 'h2', cityHidden: ' hidden', cityHeroSrc: null, cityHeroAlt: '', cityName: '', cityCount: '',
    cityListTitle: '', cafeGrid: ''
};
const EMPTY_SHEET = {
    sheetOpen: '', sheetImg: null, sheetImgFallback: null, sheetImgAlt: '', sheetCity: '', sheetName: '', sheetAddress: '',
    sheetHoursHidden: ' hidden', sheetHours: '', directions: null, appleMaps: null
};

const HOME_COMMON = {
    year,
    heroTag: 'h2',   // the home headline is only the page's <h1> on the home page
    heroSub: `<strong>${cafes.length} specialty cafés</strong> in ${cityKeys.length} cities, hand-picked and on one map.`,
    cityGrid: cityKeys.map(cityTileHtml).join('') + '\n            '
};

// Start from a clean city/ folder so renamed or removed cafés don't leave
// stale pages behind (only generated pages live there).
try {
    fs.rmSync(path.join(ROOT, 'city'), { recursive: true, force: true });
} catch (err) {
    console.warn(`Couldn't clear city/ (${err.code}); stale pages may remain.`);
}

function write(relPath, html) {
    const file = path.join(ROOT, relPath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
}

// ---------- Pages ----------

const sitemap = [];

// Home
{
    const topCities = cityKeys.slice(0, 4).map((k) => cafesData[k].name);
    const head = {
        title: pageTitle({ total: cafes.length }),
        description: clip(`${cafes.length} specialty coffee cafés in ${cityKeys.length} Bulgarian cities, from ${topCities[0]} and ${topCities[1]} to ${topCities[2]} and ${topCities[3]}, on one map. Спешълти кафенета в България.`),
        canonical: '/',
        image: OG_DEFAULT,
        imageAlt: 'BG Specialty Coffee: good coffee, all over Bulgaria',
        jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'WebSite',
                    '@id': abs('/#website'),
                    name: BRAND,
                    alternateName: 'Спешълти кафенета в България',
                    url: abs('/'),
                    inLanguage: ['en', 'bg']
                },
                {
                    '@type': 'ItemList',
                    name: 'Specialty coffee by city in Bulgaria',
                    numberOfItems: cityKeys.length,
                    itemListElement: cityKeys.map((k, i) => ({
                        '@type': 'ListItem', position: i + 1,
                        name: `Specialty coffee in ${cafesData[k].name}`,
                        url: abs(cityPath(k))
                    }))
                }
            ]
        }
    };
    const values = {
        head: headHtml(head), bodyClass: '', navBackHidden: ' hidden', homeHidden: '',
        ...HOME_COMMON, heroTag: 'h1', ...EMPTY_CITY, ...EMPTY_SHEET
    };
    write('index.html', render(values));
    sitemap.push({ loc: '/', priority: '1.0', images: [] });

    // 404: same app shell, never indexed. GitHub Pages serves it for unknown
    // paths, and app.js routes by path, so new links still work for visitors.
    write('404.html', render({
        ...values,
        head: headHtml({ ...head, title: `Page not found | ${BRAND}`, canonical: null, noindex: true })
    }));
}

// Cities and cafés
for (const key of cityKeys) {
    const city = cafesData[key];
    const cityCafes = cafes.filter((c) => c.cityKey === key);
    const n = cityCafes.length;
    const heroImg = cityImage(key, false);

    const cityValues = {
        bodyClass: 'is-city', navBackHidden: '', homeHidden: ' hidden',
        ...HOME_COMMON,
        cityTag: 'h1',
        cityHidden: '',
        cityHeroSrc: heroImg,
        cityHeroAlt: esc(`${city.name}, Bulgaria`),
        cityName: esc(city.name),
        cityCount: countLabel(n),
        cityListTitle: `Cafés in ${esc(city.name)}`,
        cafeGrid: cityCafes.map(cafeCardHtml).join('') + '\n            '
    };

    // Name as many cafés as fit in a search-result snippet (max 3)
    const describe = (k) => {
        const unique = [...new Set(cityCafes.map((c) => c.name))];
        const picked = unique.slice(0, k);
        const named = unique.length > k ? `${picked.join(', ')} and more` : listNames(picked);
        return `${n} specialty coffee cafés in ${city.name} (${cityBg(city)}) with photos and directions: ${named}.`;
    };
    let k = Math.min(3, new Set(cityCafes.map((c) => c.name)).size);
    while (k > 1 && describe(k).length > 158) k--;
    const cityHead = {
        title: pageTitle({ city: city.name, cafes: cityCafes }),
        description: clip(n === 1
            ? `The specialty coffee café in ${city.name} (${cityBg(city)}): ${cityCafes[0].name}, ${cityCafes[0].address}. Photos, map and directions.`
            : describe(k)),
        canonical: cityPath(key),
        image: heroImg,
        imageAlt: `${city.name}, Bulgaria`,
        jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'CollectionPage',
                    '@id': abs(cityPath(key)),
                    name: `Specialty coffee in ${city.name}`,
                    url: abs(cityPath(key)),
                    isPartOf: { '@id': abs('/#website') },
                    mainEntity: {
                        '@type': 'ItemList',
                        numberOfItems: n,
                        itemListElement: cityCafes.map((c, i) => ({
                            '@type': 'ListItem', position: i + 1, item: cafeSchema(c, false)
                        }))
                    }
                },
                breadcrumbs([['Home', '/'], [city.name, cityPath(key)]])
            ]
        }
    };

    write(`city/${key}/index.html`, render({ head: headHtml(cityHead), ...cityValues, ...EMPTY_SHEET }));
    sitemap.push({ loc: cityPath(key), priority: '0.8', images: [heroImg] });

    for (const cafe of cityCafes) {
        const hoursKnown = cafe.hours && cafe.hours !== HOURS_UNKNOWN;
        const cafeHead = {
            title: pageTitle({ city: city.name, cafes: cityCafes, cafe }),
            description: clip(`${cafe.name} is a specialty coffee café at ${cafe.address}, ${city.name} (${cityBg(city)}). See photos, the map and directions.`),
            canonical: cafePath(cafe),
            image: optimisedImage(cafe.image),
            imageAlt: cafe.name,
            jsonLd: {
                '@context': 'https://schema.org',
                '@graph': [
                    cafeSchema(cafe, false),
                    breadcrumbs([['Home', '/'], [city.name, cityPath(key)], [cafe.name, cafePath(cafe)]])
                ]
            }
        };
        write(`city/${key}/${cafe.slug}/index.html`, render({
            head: headHtml(cafeHead), ...cityValues,
            sheetOpen: ' open',
            sheetImg: optimisedImage(cafe.image),
            sheetImgFallback: esc(originalImage(cafe.image)),
            sheetImgAlt: esc(cafe.name),
            sheetCity: esc(city.name),
            sheetName: esc(cafe.name),
            sheetAddress: esc(cafe.address),
            sheetHoursHidden: hoursKnown ? '' : ' hidden',
            sheetHours: hoursKnown ? esc(cafe.hours) : '',
            directions: esc(directionsUrl(cafe)),
            appleMaps: esc(appleMapsUrl(cafe))
        }));
        sitemap.push({ loc: cafePath(cafe), priority: '0.6', images: [optimisedImage(cafe.image)] });
    }
}

// ---------- Sitemap ----------

const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...sitemap.map(({ loc, priority, images }) => [
        '  <url>',
        `    <loc>${esc(abs(loc))}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <priority>${priority}</priority>`,
        ...images.filter(Boolean).map((img) => `    <image:image><image:loc>${esc(abs(encodeURI(img)))}</image:loc></image:image>`),
        '  </url>'
    ].join('\n')),
    '</urlset>',
    ''
].join('\n');
write('sitemap.xml', xml);

// Warn about photos that have no optimised copy yet
const missing = cafes.filter((c) => !fs.existsSync(path.join(ROOT, optimisedImage(c.image))));
if (missing.length) {
    console.warn(`\n${missing.length} café photo(s) have no optimised copy. Run: python3 tools/optimize-images.py`);
    missing.forEach((c) => console.warn(`  - ${c.image}`));
}

console.log(`Built ${sitemap.length} pages (1 home, ${cityKeys.length} cities, ${cafes.length} cafés) + 404.html + sitemap.xml`);
