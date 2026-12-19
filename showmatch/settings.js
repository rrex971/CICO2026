window.CICOShowmatchSettings = (() => {
    const overlay = 'CICO2026';
    const endpoint = `/api/counters/settings/${overlay}`;
    const keys = {
        left: 'showmatchLeftTeam',
        right: 'showmatchRightTeam',
        leftPicture: 'showmatchLeftPicture',
        rightPicture: 'showmatchRightPicture'
    };
    const string = value => typeof value === 'string' ? value.trim() : '';
    const teams = values => ({
        left: string(values?.[keys.left]),
        right: string(values?.[keys.right]),
        leftPicture: pictureUrl(values?.[keys.leftPicture]),
        rightPicture: pictureUrl(values?.[keys.rightPicture])
    });

    function pictureUrl(value) {
        const raw = string(value);
        if (raw.length <= 400000 && /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(raw)) return raw;
        if (!raw || raw.length > 2048) return '';
        try {
            const url = new URL(raw, location.origin);
            if (url.origin === location.origin && url.pathname.startsWith('/CICO2026/assets/')) {
                return url.pathname + url.search;
            }
            if (/^https:\/\//i.test(raw) && url.protocol === 'https:' && !url.username && !url.password) return url.href;
        } catch {}
        return '';
    }

    async function settings(options) {
        const response = await fetch(endpoint, {
            cache: 'no-store', signal: AbortSignal.timeout(6000), ...options
        });
        if (!response.ok) throw new Error('Could not reach tosu settings.');
        const data = await response.json();
        if (data.error) throw new Error(data.error);
        return data;
    }

    async function load() {
        const data = await settings();
        if (!Object.values(keys).every(key => data.settings?.some(setting => setting.uniqueID === key))) {
            throw new Error('Showmatch settings are unavailable in this tosu installation.');
        }
        return teams(data.values);
    }

    async function save(values) {
        const payload = Object.entries(keys).map(([field, uniqueID]) => {
            const raw = string(values[field]);
            const value = field.endsWith('Picture') ? pictureUrl(raw) : raw;
            if (raw && !value) throw new Error('The team picture could not be saved. Choose the image again.');
            return { uniqueID, value };
        });
        const data = await settings({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (data.result !== 'success') throw new Error('tosu could not save the Showmatch settings.');
        return teams(Object.fromEntries(payload.map(({ uniqueID, value }) => [uniqueID, value])));
    }

    function watch(update) {
        const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
        const socket = new ReconnectingWebSocket(`${protocol}//${location.host}/websocket/commands?l=${overlay}`);
        socket.onopen = () => socket.send(`getSettings:${overlay}`);
        socket.onmessage = ({ data }) => {
            try {
                const { command, message } = JSON.parse(data);
                if (command === 'getSettings' && message && !message.error) update(teams(message));
            } catch {}
        };
        addEventListener('pagehide', () => socket.close(), { once: true });
    }

    return { load, save, watch };
})();
