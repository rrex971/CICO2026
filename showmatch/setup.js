(() => {
    const params = new URLSearchParams(location.search);
    const teamSize = params.get('teamSize') === '3' ? 3 : 4;
    const preview = params.get('preview') === '1';
    const sides = ['left', 'right'];
    const findPool = CICOMapData.findPool;
    const normalize = CICOMatchData.normalize;
    const open = CICOBroadcast.open;
    const updatePlayer = CICOMatchView.updatePlayer;
    let teamSettings;
    CICO2026.round = 'Showmatch';
    CICO2026.defaultRound = 'showmatch';

    CICOMapData.findPool = pools => {
        const pool = findPool(pools, 'grand-finals');
        pools.showmatch = { ...pool, round: 'Showmatch', stageId: null };
        return pools.showmatch;
    };

    CICOMatchData.normalize = data => {
        const match = normalize(data);
        const tourney = data?.tourney || {};
        let clients = tourney.clients || tourney.ipcClients || [];
        if (preview && clients.length === 2 && clients.every(client => client.ipcId === undefined)) {
            const demo = clients;
            clients = Array.from({ length: teamSize * 2 }, (_, ipcId) => {
                const side = Math.floor(ipcId / teamSize);
                const client = demo[side];
                const user = ipcId % teamSize === 0 ? client.user : { id: 0, name: `Preview player ${ipcId + 1}` };
                return { ...client, user, ipcId };
            });
        }
        const indexedClients = new Map(clients.map((client, index) => [client.ipcId ?? index, CICOMatchData.player(client)]));
        const teams = sides.map((side, index) => {
            const roster = clients.filter((client, clientIndex) => {
                const team = sides.includes(client.team) ? client.team : sides[Math.floor((client.ipcId ?? clientIndex) / teamSize)];
                return team === side;
            });
            const lobbyName = (tourney.team?.[side] || tourney.manager?.teamName?.[side] || '').trim();
            const name = teamSettings?.[side] || lobbyName || `Team ${index + 1}`;
            const players = roster.map(CICOMatchData.player).filter(Boolean);
            const scores = players.map(player => player.score).filter(Number.isFinite);
            const total = CICOMatchData.number(tourney.totalScore?.[side]);
            return {
                identity: { id: -(index + 1), name },
                score: players.length ? total ?? (scores.length ? scores.reduce((sum, score) => sum + score, 0) : null) : null
            };
        });
        return { ...match, clients: indexedClients, players: teams.map(team => team.identity), teamScores: teams.map(team => team.score) };
    };

    CICOMatchView.updatePlayer = (panel, ...args) => {
        updatePlayer(panel, ...args);
        const side = panel.classList.contains('side-1') ? 'right' : 'left';
        const picture = teamSettings?.[`${side}Picture`] || '';
        const avatar = panel.querySelector('.player-avatar');
        if (avatar.dataset.teamPicture === picture) return;
        avatar.dataset.teamPicture = picture;
        avatar.classList.remove('has-team-picture');
        avatar.querySelector('.team-picture')?.remove();
        if (!picture) return;
        const image = document.createElement('img');
        image.className = 'team-picture';
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        image.onload = () => {
            if (avatar.contains(image)) avatar.classList.add('has-team-picture');
        };
        avatar.append(image);
        image.src = picture;
    };

    CICOBroadcast.open = async onChange => {
        const context = await open(onChange);
        CICOShowmatchSettings.watch(next => {
            if (Object.keys(next).every(key => teamSettings?.[key] === next[key])) return;
            teamSettings = next;
            context.apply(context.packet || {});
        });
        return context;
    };

    window.CICOShowmatch = { teamSize };
})();
