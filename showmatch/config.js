const form = document.querySelector('#team-names');
const fields = form.querySelector('fieldset');
const status = document.querySelector('#status');
const pictures = Array.from(form.querySelectorAll('[data-picture]'), control => ({
    name: control.dataset.picture,
    input: control.querySelector('input'),
    preview: control.querySelector('img'),
    remove: control.querySelector('button'),
    value: ''
}));

function previewPicture(picture, value) {
    picture.value = value;
    picture.remove.hidden = picture.preview.hidden = !value;
    if (value) picture.preview.src = value;
    else picture.preview.removeAttribute('src');
}

function display(teams) {
    form.elements.left.value = teams.left;
    form.elements.right.value = teams.right;
    for (const picture of pictures) {
        picture.input.value = '';
        previewPicture(picture, teams[picture.name]);
    }
}

async function resizePicture(file) {
    const source = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = source;
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid picture size.');
        const size = 256;
        const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
        return canvas.toDataURL('image/webp', .9);
    } finally {
        URL.revokeObjectURL(source);
    }
}

async function save(useLobbyNames = false) {
    const teams = Object.fromEntries(new FormData(form));
    for (const picture of pictures) teams[picture.name] = picture.value;
    if (useLobbyNames) {
        teams.left = '';
        teams.right = '';
    }
    fields.disabled = true;
    status.textContent = 'Saving settings…';
    try {
        display(await CICOShowmatchSettings.save(teams));
        status.textContent = useLobbyNames ? 'Showmatch will use the lobby names.' : 'Showmatch settings saved.';
    } catch (error) {
        status.textContent = error.message || 'Could not save Showmatch settings.';
    } finally {
        fields.disabled = false;
    }
}

form.addEventListener('submit', event => {
    event.preventDefault();
    save();
});
document.querySelector('#use-lobby').addEventListener('click', () => save(true));

for (const picture of pictures) {
    picture.input.addEventListener('change', async () => {
        const file = picture.input.files[0];
        if (!file) return;
        fields.disabled = true;
        status.textContent = 'Resizing picture…';
        try {
            previewPicture(picture, await resizePicture(file));
            status.textContent = 'Picture ready to save.';
        } catch {
            picture.input.value = '';
            status.textContent = 'That file could not be opened as an image.';
        } finally {
            fields.disabled = false;
        }
    });
    picture.remove.addEventListener('click', () => {
        picture.input.value = '';
        previewPicture(picture, '');
        status.textContent = 'Save settings to remove the picture.';
    });
}

CICOShowmatchSettings.load().then(teams => {
    display(teams);
    status.textContent = '';
    fields.disabled = false;
}).catch(error => {
    status.textContent = error.message || 'Could not load Showmatch settings.';
});
