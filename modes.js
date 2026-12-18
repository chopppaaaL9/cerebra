/* modes.js: colour-mode tables for Cerebra (functional systems, blood supply, embryology, neurotransmitter, grey/white, textbook).
   brain.js reads R[id].sys/.emb/.ter/.nt first, then falls back to fields[id], then to catDefaults[category]. */
(function () {
'use strict';
// id  sys  emb  ter  nt   (one structure per line)
const T = `
precentral motor tel mca glu
sfg cognitive tel aca glu
mfg cognitive tel mca glu
ifg_op motor tel mca glu
ifg_tri cognitive tel mca glu
ifg_orb cognitive tel mca glu
medfg cognitive tel aca glu
paracentral motor tel aca glu
gyrus_rectus cognitive tel aca glu
orbital cognitive tel aca glu
aps chemosensory tel lsa none
postcentral somatosensory tel mca glu
spl somatosensory tel mca glu
smg cognitive tel mca glu
angular cognitive tel mca glu
precuneus cognitive tel aca glu
stg auditory tel mca glu
mtg cognitive tel mca glu
itg visual tel mca glu
fusiform visual tel pca glu
temporal_pole limbic tel mca glu
latocc visual tel pca glu
cuneus visual tel pca glu
lingual visual tel pca glu
subcallosal limbic tel aca glu
cingulate limbic tel aca glu
parahippo limbic tel pca glu
uncus chemosensory tel pca glu
hippocampus limbic tel pca glu
amygdala limbic tel acha glu
fornix limbic tel aca mixed
cingulum limbic tel aca glu
hc_ca1 limbic tel pca glu
hc_ca3 limbic tel pca glu
hc_dg limbic tel pca glu
hc_sub limbic tel pca glu
entorhinal limbic tel pca glu
amyg_bla limbic tel acha glu
amyg_ce limbic tel acha gaba
septal limbic tel aca ach
stria_term limbic tel acha glu
mammillary limbic dien pcom glu
thalamus somatosensory dien pcom glu
adhesion support dien pcom none
hypothalamus autonomic dien pcom peptide
mtt limbic dien pcom glu
habenula limbic dien pcom glu
pineal endocrine dien pcom none
infundibulum endocrine dien ica peptide
pit_ant endocrine non-neural ica peptide
pit_post endocrine dien ica peptide
hyp_po autonomic dien pcom mixed
hyp_sch autonomic dien pcom gaba
hyp_so endocrine dien pcom peptide
hyp_pvn endocrine dien pcom peptide
hyp_arc endocrine dien pcom peptide
hyp_vmh autonomic dien pcom glu
hyp_lh autonomic dien pcom orexin
stn motor dien pcom glu
caudate cognitive tel lsa gaba
putamen motor tel lsa gaba
gpe motor tel lsa gaba
gpi motor tel lsa gaba
sn motor mes pcom da
claustrum cognitive tel mca glu
accumbens limbic tel lsa gaba
nbm neuromodulatory tel lsa ach
th_an limbic dien pcom glu
th_md cognitive dien pca glu
th_va motor dien pcom glu
th_vl motor dien pca glu
th_vpl somatosensory dien pca glu
th_vpm somatosensory dien pca glu
th_lgn visual dien acha glu
th_mgn auditory dien pca glu
th_pulv visual dien pca glu
th_ld limbic dien pca glu
th_lp cognitive dien pca glu
th_cm neuromodulatory dien pca glu
th_ret cognitive dien pca gaba
iml cognitive dien pca glu
cc_rostrum cognitive tel aca glu
cc_genu cognitive tel aca glu
cc_body cognitive tel aca glu
cc_splenium visual tel pca glu
ant_comm chemosensory tel aca glu
post_comm visual dien pca glu
ic_ant cognitive tel lsa glu
ic_genu motor tel acha glu
ic_post motor tel acha glu
ext_capsule cognitive tel mca glu
extreme_capsule cognitive tel mca glu
corona motor tel mca glu
optic_rad visual tel mca glu
arcuate cognitive tel mca glu
cst motor tel mca glu
insula autonomic tel mca glu
cortex cognitive tel mca glu
crus motor mes acha glu
cord support spinal asa none
midbrain support mes pcom none
red_nucleus motor mes pcom glu
sup_coll visual mes sca glu
inf_coll auditory mes sca glu
pons support met basilar none
medulla support myel vert none
pyramid motor myel asa glu
olive motor myel vert glu
pyr_decuss motor myel asa glu
ml somatosensory myel basilar glu
stt somatosensory myel basilar glu
dcn somatosensory myel pica glu
cochlear_nuc auditory met aica glu
sup_olive auditory met aica mixed
lat_lemn auditory met sca glu
pag autonomic mes sca mixed
latvent support tel none none
frontal_horn support tel none none
temporal_horn support tel none none
occipital_horn support tel none none
third_vent support dien none none
monro support tel none none
aqueduct support mes none none
fourth_vent support met none none
septum_pell support tel aca none
choroid support tel acha none
mcp motor met aica glu
cb_hemi motor met sca gaba
cb_ant motor met sca gaba
cb_post motor met pica gaba
nodulus vestibular met pica gaba
flocculus vestibular met pica gaba
dentate motor met sca glu
scp motor met sca glu
icp somatosensory met pica glu
cn1 chemosensory pns none glu
olf_tract chemosensory tel aca glu
cn2 visual dien ica glu
chiasm visual dien aca glu
optic_tract visual dien acha glu
cn3 motor pns none ach
cn4 motor pns none ach
cn5 somatosensory pns none mixed
cn6 motor pns none ach
cn7 motor pns none ach
cn8 auditory pns none glu
cn9 autonomic pns none mixed
cn10 autonomic pns none ach
cn11 motor pns none ach
cn12 motor pns none ach
ica support non-neural ica none
aca support non-neural aca none
acom support non-neural aca none
mca support non-neural mca none
pcom support non-neural pcom none
pca support non-neural pca none
basilar support non-neural basilar none
vertebral support non-neural vert none
sca support non-neural sca none
aica support non-neural aica none
pica support non-neural pica none
asa support non-neural asa none
sss support non-neural none none
cs support tel mca none
ls auditory tel mca none
precs support tel mca none
postcs support tel mca none
sfs support tel mca none
ifs support tel mca none
ips support tel mca none
sts support tel mca none
its support tel mca none
calc visual tel pca none
pos support tel pca none
cings limbic tel aca none
ba4 motor tel mca glu
ba6 motor tel mca glu
ba8 cognitive tel mca glu
ba9 cognitive tel mca glu
ba10 cognitive tel aca glu
ba11 cognitive tel aca glu
ba44 motor tel mca glu
ba45 cognitive tel mca glu
ba46 cognitive tel mca glu
ba47 cognitive tel mca glu
ba312 somatosensory tel mca glu
ba5 somatosensory tel aca glu
ba7 cognitive tel mca glu
ba39 cognitive tel mca glu
ba40 cognitive tel mca glu
ba41 auditory tel mca glu
ba22 auditory tel mca glu
ba21 cognitive tel mca glu
ba20 visual tel pca glu
ba38 limbic tel mca glu
ba17 visual tel pca glu
ba18 visual tel pca glu
ba19 visual tel pca glu
retina visual dien ica glu
cochlea auditory pns aica glu
drg somatosensory pns none glu
cn3_nuc motor mes pcom ach
ew_nuc autonomic mes pcom ach
cn4_nuc motor mes sca ach
pretectal visual mes pcom glu
mes5 somatosensory mes sca glu
pr5 somatosensory met basilar glu
mo5 motor met basilar ach
sp5 somatosensory myel pica glu
cn6_nuc motor met basilar ach
pprf motor met basilar glu
mlf motor met basilar glu
fac_nuc motor met aica ach
vest_nuc vestibular met aica glu
solitary chemosensory myel pica glu
dmnx autonomic myel pica ach
cn12_nuc motor myel asa ach
ambiguus motor myel pica ach
retic autonomic met basilar mixed
lc neuromodulatory met basilar ne
raphe neuromodulatory met basilar 5ht
dorsal_horn somatosensory spinal vert glu
ventral_horn motor spinal asa ach
lat_horn autonomic spinal asa ach
cord_grey support spinal asa none
clarke somatosensory spinal vert glu
spinocereb somatosensory spinal vert glu
rubrospinal motor spinal asa glu
vestibulospinal motor spinal asa glu
`;
const fields = {};
T.trim().split('\n').forEach(l => { const [id, sys, emb, ter, nt] = l.trim().split(/\s+/); fields[id] = { sys, emb, ter, nt }; });

// fallback by category for any id without an entry (new structures from other modules)
const catDefaults = {
  fr: { sys: 'cognitive', emb: 'tel', ter: 'mca', nt: 'glu' }, pa: { sys: 'somatosensory', emb: 'tel', ter: 'mca', nt: 'glu' },
  te: { sys: 'auditory', emb: 'tel', ter: 'mca', nt: 'glu' }, oc: { sys: 'visual', emb: 'tel', ter: 'pca', nt: 'glu' },
  li: { sys: 'limbic', emb: 'tel', ter: 'pca', nt: 'glu' }, cx: { sys: 'cognitive', emb: 'tel', ter: 'mca', nt: 'glu' },
  fn: { sys: 'cognitive', emb: 'tel', ter: 'mca', nt: 'glu' }, ba: { sys: 'cognitive', emb: 'tel', ter: 'mca', nt: 'glu' },
  su: { sys: 'support', emb: 'tel', ter: 'mca', nt: 'none' }, mc: { sys: 'cognitive', emb: 'tel', ter: 'none', nt: 'glu' },
  di: { sys: 'autonomic', emb: 'dien', ter: 'pcom', nt: 'mixed' }, th: { sys: 'somatosensory', emb: 'dien', ter: 'pca', nt: 'glu' },
  en: { sys: 'endocrine', emb: 'dien', ter: 'ica', nt: 'peptide' }, bg: { sys: 'motor', emb: 'tel', ter: 'lsa', nt: 'gaba' },
  wm: { sys: 'cognitive', emb: 'tel', ter: 'mca', nt: 'glu' }, vt: { sys: 'support', emb: 'tel', ter: 'none', nt: 'none' },
  bs: { sys: 'support', emb: 'mes', ter: 'basilar', nt: 'none' }, bn: { sys: 'motor', emb: 'met', ter: 'basilar', nt: 'mixed' },
  cb: { sys: 'motor', emb: 'met', ter: 'sca', nt: 'gaba' }, cn: { sys: 'motor', emb: 'pns', ter: 'none', nt: 'ach' },
  ar: { sys: 'support', emb: 'non-neural', ter: 'none', nt: 'none' }, so: { sys: 'somatosensory', emb: 'pns', ter: 'none', nt: 'glu' },
  sc: { sys: 'motor', emb: 'spinal', ter: 'asa', nt: 'glu' }, pn: { sys: 'autonomic', emb: 'pns', ter: 'none', nt: 'ach' },
  me: { sys: 'support', emb: 'non-neural', ter: 'ext', nt: 'none' }, nm: { sys: 'neuromodulatory', emb: 'met', ter: 'basilar', nt: 'mixed' }
};

const palettes = {
  sys: { motor: '#ff7a45', somatosensory: '#4fb3ff', visual: '#ffd84a', auditory: '#b07cff', vestibular: '#46e0c8', chemosensory: '#8bdc4c', limbic: '#ff5fa8', autonomic: '#ff9f3a', cognitive: '#6fa0ff', neuromodulatory: '#e5e86a', endocrine: '#c97b52', support: '#7d8b94' },
  ter: { aca: '#3fa9ff', mca: '#ff5a4d', pca: '#ffd23f', acha: '#b98cff', lsa: '#ff9a3c', pcom: '#44e0b5', basilar: '#2fd05a', sca: '#ff7ec0', aica: '#8ef0ff', pica: '#c4e24a', vert: '#4a7dff', asa: '#9a6bff', ica: '#ff3b5c', ext: '#a4a9b0', none: '#4c565e' },
  emb: { tel: '#4f9dff', dien: '#ffb347', mes: '#ff5a5f', met: '#5be08a', myel: '#b57cff', spinal: '#4fe0d8', pns: '#ffe066', 'non-neural': '#8a949b' },
  nt: { glu: '#ffd24a', gaba: '#4da6ff', gly: '#8ef0ff', da: '#ff5c5c', ne: '#ff9d3c', '5ht': '#b57cff', ach: '#58e07a', his: '#ff7ec0', orexin: '#46e0c8', peptide: '#d98cff', mixed: '#a8b3ba', none: '#4c565e' },
  gw: { grey: '#a9a6b0', white: '#f2ede2', csf: '#4aa8ff', vessel: '#ff3b5c', nerve: '#ffe27a', meninges: '#c9a47c', other: '#6b757c' },
  textbook: { fr: '#f4b6a6', pa: '#f6dc96', te: '#a9dcb0', oc: '#b9b3ec', li: '#e6b0d6', cx: '#e8c6bd', fn: '#f7d59c', ba: '#cfd8e6', su: '#d6c9c0', di: '#f2c28f', th: '#f4cf9e', en: '#d9b3e8', bg: '#e7d98a', wm: '#f5f1e6', vt: '#a9cdf0', bs: '#a8d8c8', bn: '#9fd0b4', cb: '#e9b3c9', cn: '#f1e08a', ar: '#e88c97', so: '#c2d99a', sc: '#a6d5d6', pn: '#d9cf8f', me: '#d8c7a8', mc: '#d6b8e0', nm: '#c4b4ec' }
};
const L = a => a.map(([k, n]) => ({ k, n }));
const legends = {
  sys: L([['motor', 'Motor'], ['somatosensory', 'Somatosensory'], ['visual', 'Visual'], ['auditory', 'Auditory'], ['vestibular', 'Vestibular'], ['chemosensory', 'Chemosensory (smell, taste)'], ['limbic', 'Limbic & memory'], ['autonomic', 'Autonomic & homeostasis'], ['cognitive', 'Association & cognition'], ['neuromodulatory', 'Neuromodulatory'], ['endocrine', 'Neuroendocrine'], ['support', 'Support / CSF / vessels']]),
  ter: L([['aca', 'ACA'], ['mca', 'MCA'], ['pca', 'PCA'], ['acha', 'Anterior choroidal'], ['lsa', 'Lenticulostriate (MCA)'], ['pcom', 'PCom / thalamoperforators'], ['basilar', 'Basilar perforators'], ['sca', 'SCA'], ['aica', 'AICA'], ['pica', 'PICA'], ['vert', 'Vertebral / post. spinal'], ['asa', 'Anterior spinal'], ['ica', 'ICA branches'], ['ext', 'External / dural'], ['none', 'Not arterial']]),
  emb: L([['tel', 'Telencephalon (forebrain)'], ['dien', 'Diencephalon (forebrain)'], ['mes', 'Mesencephalon (midbrain)'], ['met', 'Metencephalon (pons, cerebellum)'], ['myel', 'Myelencephalon (medulla)'], ['spinal', 'Spinal cord'], ['pns', 'Neural crest / placode (PNS)'], ['non-neural', 'Non-neural']]),
  nt: L([['glu', 'Glutamate'], ['gaba', 'GABA'], ['gly', 'Glycine'], ['da', 'Dopamine'], ['ne', 'Noradrenaline'], ['5ht', 'Serotonin'], ['ach', 'Acetylcholine'], ['his', 'Histamine'], ['orexin', 'Orexin'], ['peptide', 'Neuropeptide / hormone'], ['mixed', 'Mixed'], ['none', 'None / structural']]),
  gw: L([['grey', 'Grey matter (cell bodies)'], ['white', 'White matter (tracts)'], ['csf', 'CSF spaces'], ['vessel', 'Blood vessels'], ['nerve', 'Cranial / peripheral nerves'], ['meninges', 'Meninges & sinuses']])
};
window.CEREBRA_MODES = { fields, catDefaults, palettes, legends };
})();
