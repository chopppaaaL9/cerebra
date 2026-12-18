// anat-phase.js: missing venous structures (occipital sinus, inferior petrosal sinus, superior ophthalmic vein, pterygoid plexus, emissary veins)
// and the Study-tab "Venous drainage" pathway.
const _ph = (o) => Object.assign({ c: 'me', sys: 'support', emb: 'non-neural', ter: 'none', nt: 'none' }, o);
Object.assign(window.R, {
  occipital_s: _ph({ n: 'Occipital sinus', s: 'Occipital sinus', a: 'Sinus occipitalis',
    d: 'The smallest dural venous sinus, running in the attached margin of the falx cerebelli down the internal occipital crest to the foramen magnum.',
    loc: 'Arises near the confluence of sinuses (torcular) and descends in the midline of the posterior fossa; it communicates with the marginal sinuses around the foramen magnum and the internal vertebral venous plexus.',
    fn: 'Drains the posterior fossa dura and offers a small alternative outflow from the confluence to the vertebral venous plexus.',
    conn: 'Confluence of sinuses → occipital sinus → marginal sinuses → internal vertebral venous plexus / sigmoid sinus.',
    bs: 'Venous: tributaries from the falx cerebelli and posterior fossa dura.',
    cl: 'Usually insignificant, but can be large and must be recognised at posterior fossa surgery; it can bleed heavily when the falx cerebelli is divided in suboccipital craniotomy.',
    ph: 'Valveless like all dural sinuses, so flow direction depends on pressure.',
    rel: ['confluence', 'falx', 'transverse_s', 'sigmoid_s', 'cist_magna', 'emissary'] }),
  inf_petrosal: _ph({ n: 'Inferior petrosal sinus', s: 'Inf. petrosal sinus', a: 'Sinus petrosus inferior',
    d: 'A paired dural sinus running in the groove between the petrous temporal bone and the basilar part of the occipital bone, from the cavernous sinus to the jugular bulb.',
    loc: 'Courses along the petro-occipital fissure and exits through the anterior compartment of the jugular foramen, with CN IX, X and XI passing nearby.',
    fn: 'Drains the cavernous sinus (and labyrinthine veins) into the internal jugular vein; the superior petrosal sinus drains it into the transverse-sigmoid junction.',
    conn: 'Cavernous sinus → inferior petrosal sinus → jugular bulb / internal jugular vein.',
    bs: 'Venous.',
    cl: 'Inferior petrosal sinus sampling (ACTH gradient between petrosal and peripheral blood) localises pituitary microadenomas in Cushing disease. Cavernous sinus thrombosis can spread along it.',
    ph: 'Receives the labyrinthine vein from the inner ear and veins of the pons and medulla.',
    rel: ['cavernous_s', 'sup_petrosal', 'sigmoid_s', 'ijv', 'pit_ant'] }),
  sup_ophth_vein: _ph({ n: 'Superior ophthalmic vein', s: 'Sup. ophthalmic v.', a: 'Vena ophthalmica superior',
    d: 'The principal vein of the orbit, running from the medial angle of the eye through the superior orbital fissure into the cavernous sinus.',
    loc: 'Begins as an anastomosis of the supraorbital and angular veins (facial vein tributary) and traverses the orbit under the superior rectus.',
    fn: 'Drains the orbit and forehead to the cavernous sinus. It has no valves, so it forms a route by which facial infection reaches the intracranial venous system.',
    conn: 'Angular / supraorbital veins (facial vein) → superior ophthalmic vein → cavernous sinus; also connects to the pterygoid plexus via the inferior ophthalmic vein.',
    bs: 'Venous (with the inferior ophthalmic vein).',
    cl: 'Danger triangle of the face: infection of the upper lip or nose can spread via the angular and ophthalmic veins to the cavernous sinus, causing septic cavernous sinus thrombosis (proptosis, chemosis, ophthalmoplegia CN III, IV, VI, V1 sensory loss). A carotid-cavernous fistula produces a pulsatile, dilated superior ophthalmic vein with a bruit.',
    ph: 'Valveless, so flow is bidirectional.',
    rel: ['cavernous_s', 'eye', 'pterygoid_plexus', 'ophth', 'cn3', 'cn6'] }),
  pterygoid_plexus: _ph({ n: 'Pterygoid venous plexus', s: 'Pterygoid plexus', a: 'Plexus venosus pterygoideus',
    d: 'A network of veins in the infratemporal fossa around the pterygoid muscles that links the face to the cavernous sinus.',
    loc: 'Lies between the temporalis and lateral pterygoid muscles; communicates with the cavernous sinus through emissary veins of foramen ovale and foramen lacerum, and with the facial vein via the deep facial vein.',
    fn: 'Drains the deep face and muscles of mastication to the maxillary vein; provides an extracranial route to the cavernous sinus.',
    conn: 'Deep face → pterygoid plexus → maxillary vein → retromandibular vein; emissary veins ↔ cavernous sinus; inferior ophthalmic vein ↔ plexus.',
    bs: 'Venous.',
    cl: 'A route for spread of infection (dental, deep facial) to the cavernous sinus; relevant to inferior alveolar nerve block haematoma risk.',
    ph: 'Valveless, so flow is determined by pressure gradients (mastication pumps blood).',
    rel: ['cavernous_s', 'sup_ophth_vein', 'emissary'] }),
  emissary: _ph({ n: 'Emissary veins', s: 'Emissary veins', a: 'Venae emissariae',
    d: 'Valveless veins passing through skull foramina that connect the dural venous sinuses with the scalp and extracranial veins.',
    loc: 'Named by the foramen they use: parietal (SSS ↔ scalp), mastoid (sigmoid sinus ↔ occipital / posterior auricular veins), condylar (sigmoid sinus ↔ vertebral venous plexus), occipital, and those through foramen ovale and lacerum (cavernous sinus ↔ pterygoid plexus).',
    fn: 'Pressure-relief and alternative venous outflow, especially when the jugular route is obstructed.',
    conn: 'Dural sinuses ↔ diploic and scalp veins ↔ extracranial venous plexuses; bidirectional.',
    bs: 'Venous.',
    cl: 'Route for spread of scalp infection and osteomyelitis to the dural sinuses (sinus thrombosis, subdural empyema). The mastoid emissary can bleed in mastoid surgery.',
    ph: 'The absence of valves lets them reverse flow.',
    rel: ['sss', 'sigmoid_s', 'cavernous_s', 'pterygoid_plexus', 'occipital_s'] })
});
['confluence', 'cavernous_s', 'sup_petrosal', 'sigmoid_s', 'ijv'].forEach(k => { const r = window.R[k]; if (r) { r.rel = (r.rel || []).slice(); ['occipital_s', 'inf_petrosal', 'sup_ophth_vein', 'emissary', 'pterygoid_plexus'].forEach(x => { if (!r.rel.includes(x) && ((k === 'confluence' && x === 'occipital_s') || (k === 'cavernous_s' && x !== 'occipital_s') || (k === 'sup_petrosal' && x === 'inf_petrosal') || (k === 'sigmoid_s' && (x === 'emissary' || x === 'inf_petrosal' || x === 'occipital_s')) || (k === 'ijv' && x === 'inf_petrosal'))) r.rel.push(x); }); } });

(window.CEREBRA_EXT = window.CEREBRA_EXT || []).push({
  name: 'phase',
  build(A) {
    const o = (grp, alpha) => ({ grp, layer: 'mening', tint: 0x7a6aff, tis: 0x3a2f7a, alpha: alpha || 0.9, m: 8 });
    const K = A.K && A.K.sss;
    const tv = (id, pts, r, grp) => A.tube(id, pts, r, o(grp));
    // occipital sinus: from the torcular down the posterior fossa midline to the foramen magnum
    tv('occipital_s', [[0, -0.2, -1.07], [0, -0.42, -1.0], [0, -0.7, -0.86], [0, -0.93, -0.7]], 0.007, 'mid');
    A.pair((s, mx) => {
      // inferior petrosal: cavernous sinus -> jugular bulb
      tv('inf_petrosal', [[0.17, -0.45, 0.17], [0.25, -0.62, 0.0], [0.38, -0.8, -0.2], [0.49, -0.9, -0.3]].map(p => mx(p)), 0.007, s > 0 ? 'deepR' : 'deepL');
      // superior ophthalmic vein: orbit -> cavernous sinus
      tv('sup_ophth_vein', [[0.27, -0.2, 0.98], [0.24, -0.26, 0.72], [0.2, -0.36, 0.44], [0.16, -0.43, 0.3]].map(p => mx(p)), 0.005, s > 0 ? 'deepR' : 'deepL');
      // pterygoid plexus (infratemporal fossa) + its link to the cavernous sinus (emissary of foramen ovale)
      A.ell('pterygoid_plexus', mx([0.52, -0.66, 0.42]), [0.06, 0.04, 0.07], { grp: s > 0 ? 'deepR' : 'deepL', layer: 'mening', tint: 0x7a6aff, tis: 0x3a2f7a, alpha: 0.55, seg: [12, 8] });
      tv('emissary', [[0.19, -0.45, 0.2], [0.34, -0.55, 0.32], [0.5, -0.63, 0.4]].map(p => mx(p)), 0.004, s > 0 ? 'deepR' : 'deepL');
      // mastoid emissary: sigmoid sinus -> scalp
      tv('emissary', [[0.62, -0.58, -0.6], [0.72, -0.56, -0.66], [0.82, -0.55, -0.7]].map(p => mx(p)), 0.004, s > 0 ? 'deepR' : 'deepL');
      // parietal emissary: SSS -> scalp (rises just past the dura)
      if (K) { const p = K[3]; tv('emissary', [[0.03 * s, p[1] - 0.005, p[2] - 0.22], [0.07 * s, p[1] + 0.07, p[2] - 0.22], [0.1 * s, p[1] + 0.14, p[2] - 0.22]], 0.004, s > 0 ? 'hemiR' : 'hemiL'); }
    });
  },
  pathways(A) {
    const S = (ids, at, f, t, d, extra) => Object.assign({ ids, lv: 'vs', at, f, t, d }, extra || {});
    const Y = id => () => A.centroid(id) || [0, 0, 0];
    return [{
      id: 'venous', name: 'Venous drainage', sub: 'Cortex → bridging veins → superior sagittal sinus → confluence → transverse → sigmoid → internal jugular vein; deep veins → vein of Galen → straight sinus',
      col: 0x7a6aff, deep: true, cam: [1, 0.35, -0.5], dist: 4.2, layers: ['mening', 'art'], steps: [
        S(['bridging'], [0.2, 0.84, 0.0], ['Superficial cerebral veins', 'Cross the subdural space'], 'Cortical (bridging) veins', 'Superficial cerebral veins on the hemispheric convexity drain the cortex and cross the subdural space to enter the superior sagittal sinus. Their thin walls are torn by shearing (acceleration-deceleration) injury, producing subdural haematoma, commonly in the elderly with cerebral atrophy and in alcoholics.'),
        S(['trolard', 'labbe'], [0.55, 0.45, 0.1], ['Superior anastomotic (Trolard)', 'Inferior anastomotic (Labbé)'], 'Anastomotic veins', 'The superior anastomotic vein (of Trolard) links the superficial middle cerebral vein with the superior sagittal sinus; the inferior anastomotic vein (of Labbé) links it with the transverse sinus. Thrombosis here can infarct the temporal or parietal cortex, sometimes haemorrhagically.'),
        S(['sss', 'arach_gran'], () => A.K.sss[8], ['Triangular lumen in the falx root', 'CSF absorption'], 'Superior sagittal sinus', 'Runs in the attached margin of the falx cerebri from the foramen caecum to the confluence of sinuses. Arachnoid granulations project into its lacunae and return CSF to the blood. Thrombosis (pregnancy, dehydration, thrombophilia) causes headache, raised ICP and venous infarcts.', { cam: [1, 0.45, 0.1], dist: 4.4 }),
        S(['confluence', 'straight_s'], [0, -0.17, -1.05], ['Torcular Herophili', 'Meets the straight sinus'], 'Confluence of sinuses', 'The superior sagittal sinus usually turns to the right transverse sinus; the straight sinus usually drains to the left. The right side is therefore commonly dominant, and hypoplasia of one transverse sinus is frequent.'),
        S(['transverse_s', 'tentorium'], [0.45, -0.09, -0.9], ['In the attached edge of the tentorium', 'Vein of Labbé enters'], 'Transverse sinus', 'Runs laterally in the attached border of the tentorium cerebelli along the occipital bone groove; the right is usually larger. The superior petrosal sinus joins at the transverse-sigmoid junction.'),
        S(['sigmoid_s', 'sup_petrosal'], [0.6, -0.65, -0.55], ['S-shaped groove behind the mastoid', 'Mastoid emissary'], 'Sigmoid sinus', 'Curves down behind the petrous bone. Mastoiditis can cause sigmoid sinus thrombosis. Receives the superior petrosal sinus and the mastoid emissary vein.'),
        S(['ijv', 'inf_petrosal'], [0.45, -1.2, -0.22], ['Jugular foramen', 'CN IX, X, XI nearby'], 'Internal jugular vein', 'The sigmoid sinus exits through the jugular foramen as the internal jugular vein (jugular bulb), joined by the inferior petrosal sinus; it descends in the carotid sheath to join the subclavian vein. Jugular bulb thrombosis can compress CN IX, X, XI (Vernet syndrome).', { cam: [1, 0.2, 0.2], dist: 4.4 }),
        S(['icv', 'rosenthal'], [0.02, 0.1, -0.22], ['Deep system', 'Thalamostriate, septal, choroidal veins'], 'Internal cerebral & basal veins', 'The deep system drains the thalamus, basal ganglia, internal capsule and periventricular white matter. The paired internal cerebral veins run in the velum interpositum; each basal vein of Rosenthal winds round the cerebral peduncle.', { cam: [1, 0.5, 0.2], dist: 3.6 }),
        S(['galen'], [0, 0.125, -0.38], ['Great cerebral vein', 'Short, thin-walled'], 'Vein of Galen', 'The internal cerebral veins and basal veins unite beneath the splenium of the corpus callosum to form the great cerebral vein. Vein of Galen malformation causes high-output heart failure and hydrocephalus in neonates.'),
        S(['inf_sag', 'straight_s'], [0, 0.0, -0.62], ['Inferior sagittal sinus joins Galen', 'Courses in the falx–tentorium junction'], 'Straight sinus', 'The vein of Galen and the inferior sagittal sinus form the straight sinus along the junction of the falx cerebri and tentorium, flowing back to the confluence of sinuses.'),
        S(['occipital_s', 'emissary'], [0, -0.55, -0.97], ['Collateral outflow', 'Valveless'], 'Alternative routes', 'The occipital sinus drains toward the vertebral venous plexus; emissary veins (parietal, mastoid, condylar) connect sinuses with scalp veins, and the cavernous sinus drains through the ophthalmic veins and pterygoid plexus to the face. Lack of valves means infection can spread in either direction.', { cam: [1, 0.2, -0.5], dist: 4.2 }),
        S(['cavernous_s', 'sup_ophth_vein', 'pterygoid_plexus'], [0.17, -0.43, 0.25], ['Superior ophthalmic vein', 'Danger triangle of the face'], 'Cavernous sinus connections', 'The cavernous sinus receives the superior ophthalmic vein and drains via the superior and inferior petrosal sinuses; it communicates with the pterygoid plexus. It transmits ICA, CN VI inside and CN III, IV, V1, V2 in its lateral wall, so thrombosis produces ophthalmoplegia and V1/V2 sensory loss.', { cam: [0.8, 0.3, 1], dist: 3.6 })
      ]
    }];
  },
  proj: {},
  sections: []
});
