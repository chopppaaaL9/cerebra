# Cerebra

A full-screen, interactive 3D brain with a holographic heads-up display, for studying neuroanatomy.

- Rotate, zoom, slice and explode the model; click any gyrus, sulcus, Brodmann area, deep nucleus, ventricle, artery, cranial nerve or tract for its definition, location, function, connections, blood supply and clinical notes.
- Twelve colour modes (keys 1-9, 0): hologram, tissue, atlas, Brodmann, functional systems, blood-supply territories, embryology, neurotransmitter, grey vs white matter, textbook (exam diagram, light background), clinical/lesion heat and depth, each with a clickable legend that isolates a group.
- Per-structure explode (regions part first, then every nucleus and tract), also inside brainstem cross-sections and the spinal-cord diagrams.
- Seeing inside: Focus mode (F), cut-away in front of the selected structure (X), a peel slider (cortex, white matter, basal nuclei), mid-sagittal and basal views, split hemispheres, and hover-to-peek from the structure list.
- Adaptive resolution, half-resolution bloom and a low-quality toggle keep the frame rate up.
- 14 animated pathways (movement, touch, pain, descending pain control, vision, hearing, language, Papez circuit, reward, basal ganglia direct and indirect, cerebellar loop, CSF circulation, blood supply) that start at the sense organ or spinal nerve and follow the real tracts and relay nuclei. Each step shows its level of the nervous system, which side of the brain the signal is on, where it crosses the midline, and key facts (neuron order, transmitter, fibre type).

## Running it

It is a static site with no build step: `index.html`, `brain.js` (3D model and interface) and `data.js` (the anatomy notes). Three.js and fonts load from public CDNs. Open it through any web server, or visit the GitHub Pages site.

The brain is generated procedurally, so it is accurate for learning layout and relations, but the exact folding pattern is not taken from a real scan and coordinates are approximate.
