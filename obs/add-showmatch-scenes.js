(function (root) {
    const geometry = typeof module === 'undefined' ? root.CICOShowmatchGeometry : require('../showmatch/geometry.js');
    const overlayPath = /\/CICO2026\/(gameplay|mappool)(?:\/index\.html|\/)?$/i;
    const captureTitle = /(Tournament Client\s+)\d+(?=:)/i;

    function merge(collection, cico) {
        if (!Array.isArray(collection.sources) || !Array.isArray(collection.scene_order) || !collection.name) {
            throw new Error('Choose an OBS Studio scene collection export.');
        }
        const result = structuredClone(collection);
        result.name = `${collection.name} + Showmatch`;
        const original = [...result.sources, ...(result.groups || [])];
        const names = new Set(original.map(source => source.name));
        const byName = (sources, name) => sources.find(source => source.name === name);
        const sourceFor = item => original.find(source => item.source_uuid && source.uuid === item.source_uuid) || byName(original, item.name);
        const generated = (template, label) => {
            let name = label;
            for (let copy = 2; names.has(name); copy++) name = `${label} (${copy})`;
            names.add(name);
            const source = { ...structuredClone(template), name, uuid: crypto.randomUUID(), hotkeys: {} };
            result.sources.push(source);
            return source;
        };
        const pathFor = source => {
            try { return new URL(source?.settings?.url).pathname; } catch { return ''; }
        };
        const isOverlay = (source, kind) => source?.id === 'browser_source' && overlayPath.exec(pathFor(source))?.[1].toLowerCase() === kind;
        const isCapture = source => ['game_capture', 'window_capture'].includes(source?.id) &&
            captureTitle.test(source.settings?.window || '');
        const sceneFor = (name, kind) =>
            original.find(source => source.id === 'scene' && source.settings?.items?.some(item => isOverlay(sourceFor(item), kind))) ||
            original.find(source => source.name === name && source.id === 'scene');
        const fallback = name => byName(cico.sources, name);
        const gameplayItems = sceneFor('Gameplay', 'gameplay')?.settings?.items || [];
        const capture = gameplayItems.map(sourceFor).find(isCapture) || original.find(isCapture) ||
            fallback('CICO2026 Tournament Client 0');
        const captures = Array.from({ length: 8 }, (_, id) => {
            const source = generated(capture, `CICO2026 Showmatch Client ${id}`);
            source.settings.window = capture.settings.window.replace(captureTitle, (_, prefix) => prefix + id);
            return source;
        });
        const resolution = result.resolution || result.migration_resolution || { x: 1920, y: 1080 };
        const { x: width, y: height } = resolution;
        if (!(width > 0 && height > 0)) throw new Error('This OBS collection has an invalid canvas size.');
        const scale = Math.min(width / 1920, height / 1080);
        const insetX = (width - 1920 * scale) / 2;
        const insetY = (height - 1080 * scale) / 2;

        function place(source, rect) {
            const pos = { x: insetX + rect.x * scale, y: insetY + rect.y * scale };
            const bounds = { x: rect.width * scale, y: rect.height * scale };
            return {
                name: source.name, source_uuid: source.uuid, visible: true, locked: true,
                rot: 0, align: 5, bounds_type: 2, bounds_align: 0, bounds_crop: false,
                scale_ref: { x: width, y: height },
                pos, pos_rel: { x: (2 * pos.x - width) / height, y: (2 * pos.y - height) / height },
                scale: { x: 1, y: 1 }, scale_rel: { x: 1, y: 1 },
                bounds, bounds_rel: { x: 2 * bounds.x / height, y: 2 * bounds.y / height },
                crop_left: 0, crop_top: 0, crop_right: 0, crop_bottom: 0, scale_filter: 'bicubic'
            };
        }

        function addScene(label, name, kind, url, layout) {
            const existing = sceneFor(name, kind);
            const items = [...(existing?.settings?.items || [])].filter(item => !isCapture(sourceFor(item)));
            const browserIndex = items.findIndex(item => isOverlay(sourceFor(item), kind));
            const browserTemplate = sourceFor(items[browserIndex] || {}) || fallback(`CICO2026 ${name} Overlay`);
            const overlay = generated(browserTemplate, `CICO2026 ${label} Overlay`);
            const sourceUrl = new URL(overlay.settings.url);
            sourceUrl.pathname = sourceUrl.pathname.replace(overlayPath, '/CICO2026/');
            overlay.settings = { ...overlay.settings, url: new URL(url, sourceUrl).href, width: 1920, height: 1080 };
            const captureItems = layout.map(rect => place(captures[rect.ipcId], rect));
            const overlayItem = place(overlay, { x: 0, y: 0, width: 1920, height: 1080 });
            const casterIndex = items.findIndex(item => sourceFor(item)?.settings?.url?.includes('streamkit.discord.com'));
            const insertAt = browserIndex >= 0 ? browserIndex : casterIndex >= 0 ? casterIndex : items.length;
            items.splice(insertAt, Number(browserIndex >= 0), ...captureItems, overlayItem);
            const scene = generated(existing || fallback(name), label);
            scene.settings = {
                ...scene.settings, custom_size: false,
                items: items.map((item, index) => ({ ...item, id: index + 1 })),
                id_counter: items.length
            };
            const transitions = new Set((result.transitions || []).map(transition => transition.name));
            if (scene.private_settings?.transition && !transitions.has(scene.private_settings.transition)) {
                delete scene.private_settings.transition;
                delete scene.private_settings.transition_duration;
            }
            result.scene_order.push({ name: scene.name });
        }

        for (const size of [3, 4]) addScene(`Showmatch ${size}v${size} Gameplay`, 'Gameplay', 'gameplay', `showmatch-gameplay/?teamSize=${size}`, geometry.captures(size));
        addScene('Showmatch Mappool', 'Mappool', 'mappool', 'showmatch-mappool/', []);
        return result;
    }

    if (typeof module !== 'undefined') module.exports = { merge };
    else root.CICOShowmatchScenes = { merge };
})(typeof window === 'undefined' ? globalThis : window);
