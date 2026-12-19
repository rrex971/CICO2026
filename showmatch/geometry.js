(function (root) {
    function captures(teamSize) {
        const width = 312;
        const height = width * 3 / 4;
        const columnGap = 40;
        const columnStep = width + columnGap;
        const gridWidth = 4 * width + 3 * columnGap;
        const left = 22 + (1412 - gridWidth) / 2;
        return Array.from({ length: teamSize * 2 }, (_, ipcId) => {
            const index = ipcId % teamSize;
            const side = Math.floor(ipcId / teamSize);
            const column = teamSize === 3 && index === 2 ? .5 : index % 2;
            return {
                ipcId, side,
                x: left + (side * 2 + column) * columnStep,
                y: index < 2 ? 204 : 204 + height + 68,
                width, height, radius: 14
            };
        });
    }

    if (typeof module !== 'undefined') module.exports = { captures };
    else root.CICOShowmatchGeometry = { captures };
})(typeof window === 'undefined' ? globalThis : window);
