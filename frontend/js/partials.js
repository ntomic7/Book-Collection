export async function loadPartials()
{
    const slots = document.querySelectorAll('[data-include]')

    await Promise.all([...slots].map(async slot => {
        const response = await fetch(slot.dataset.include);
        if(!response.ok) throw new Error(`Could not load ${slot.dataset.include}`);

        slot.innerHTML = await response.text();
    }));
}
