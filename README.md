# Cerebra

A full-screen, interactive 3D brain with a holographic heads-up display, for studying neuroanatomy.

- Rotate, zoom, slice and explode the model; click any gyrus, sulcus, Brodmann area, deep nucleus, ventricle, artery, cranial nerve or tract for its definition, location, function, connections, blood supply and clinical notes.
- Four render modes: hologram, tissue, atlas and Brodmann.
- 14 animated pathways (movement, touch, pain, descending pain control, vision, hearing, language, Papez circuit, reward, basal ganglia direct and indirect, cerebellar loop, CSF circulation, blood supply) that start at the sense organ or spinal nerve and follow the real tracts and relay nuclei. Each step shows its level of the nervous system, which side of the brain the signal is on, where it crosses the midline, and key facts (neuron order, transmitter, fibre type).

## Running it

It is a static site with no build step: `index.html`, `brain.js` (3D model and interface) and `data.js` (the anatomy notes). Three.js and fonts load from public CDNs. Open it through any web server, or visit the GitHub Pages site.

The brain is generated procedurally, so it is accurate for learning layout and relations, but the exact folding pattern is not taken from a real scan and coordinates are approximate.
