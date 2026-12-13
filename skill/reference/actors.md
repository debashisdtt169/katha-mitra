# Actor catalogue (generated from the engine; do not edit by hand)

### card
Glass card with a title, short text and bullets. Use for definitions, key facts and lists; also the fallback for any unknown actor type.
- params: title:text (heading); text:text (one or two sentences); bullets:list=[] (short bullet lines); kicker:text (small capitals above the title); accent:color="cyan"; width:num=2.6 [1..6]
- parts: card

### title
Big floating title words with an optional subtitle, no box. For chapter openers and the one key term of a scene.
- params: text:text="Title"; sub:text; color:color="#f6f2e8"; accent:color="gold"; width:num=3.4 [1..8]
- parts: text

### number
A big glowing number that counts to its value (animate value with "to"). For statistics: 46 chromosomes, 72 beats per minute, 38 ATP.
- params: value:num=0 (animate this); decimals:num=0 [0..3]; prefix:text; suffix:text; caption:text; color:color="gold"
- parts: number

### arrow
A glowing curved arrow from one actor (or "actor.part", or [x,y,z]) to another. Animate grow 0→1 to draw it.
- params: from:json=[-1.5,0,0] (actor id, "id.part" or [x,y,z]); to:json=[1.5,0,0]; color:color="gold"; grow:num=1 [0..1]; curve:num=0.2 [-1..1]; width:num=0.035 [0.005..0.3]; gap:num=0.15 [0..2] (keep clear of the ends (fraction of each actor size))
- parts: head, tail

### flow
A stream of glowing particles from one actor/part/point to another: oxygen diffusing, ions crossing, signals, blood, water, food. rate 0 stops it.
- params: from:json=[-1.5,0,0]; to:json=[1.5,0,0]; color:color="cyan"; rate:num=1 [0..3] (speed and density); count:num=40 [4..160]; size:num=0.06 [0.01..0.4]; curve:num=0.15 [-1..1]; spread:num=0.12 [0..1.5]; text:text (optional symbol on the particles, e.g. O₂)
- parts: start, end

### graph
A chart that draws itself (animate draw 0→1) with a moving marker. Preset curves: linear, exp, j_curve, logistic, s_curve, sigmoid, oxygen, saturation, michaelis, light, bell, optimum, temperature, decay, action_potential, hormone, oscillate. Or give points [[x,y],...] in 0..1. shift slides the curve sideways (Bohr effect); curve2 adds a faint comparison curve.
- params: curve:enum="sigmoid" {linear|exp|j_curve|logistic|s_curve|sigmoid|oxygen|saturation|michaelis|light|bell|optimum|temperature|decay|action_potential|hormone|oscillate}; points:json=null; curve2:text (second preset for comparison); draw:num=1 [0..1]; marker:num=-1 [-1..1] (x of a glowing dot on the curve; -1 hides); shift:num=0 [-0.5..0.5]; title:text; xlabel:text; ylabel:text; color:color="cyan"; color2:color="magenta"; width:num=3.2 [1..6]
- parts: curve, marker, axes, peak

### cycle
A cycle diagram: labelled stations on a ring with a glowing pulse running around it (Calvin cycle, Krebs cycle, cardiac cycle, menstrual cycle, nitrogen cycle, cell cycle). Animate step to light station n (1-based).
- params: items:list=["Step one","Step two","Step three","Step four"]; title:text; step:num=0 [0..20]; speed:num=1 [0..5]; color:color="cyan"; radius:num=1.6 [0.6..4]; colorful:bool=true
- parts: center, pulse, <item>

### pathway
A chain of labelled steps joined by arrows, left to right or top to bottom (glycolysis, the flow of genetic information DNA→RNA→protein, a reflex arc, digestion, a food chain). Animate reveal (how many steps show) and step (which glows).
- params: items:list=["DNA","RNA","Protein"]; reveal:num=99 [0..99]; step:num=0 [0..30]; vertical:bool=false; color:color="cyan"; title:text; gap:num=1.3 [0.5..3]
- parts: <item>, first, last

### timeline
A glowing timeline of dated events ("1665: Hooke names the cell"). Animate progress 0→1 to travel along it and focus to light event n (1-based). For history of discoveries.
- params: items:list=["1665: Robert Hooke names the cell","1838: Schleiden and Schwann","1855: Virchow — omnis cellula e cellula"]; progress:num=1 [0..1]; focus:num=0 [0..30]; color:color="gold"; length:num=5 [2..12]
- parts: <year or label>, now

### punnett
A Punnett square for a monohybrid (Tt × Tt) or dihybrid (RrYy × RrYy) cross. Squares fill in as reveal goes 0→1; offspring showing the dominant first trait glow in dom colour.
- params: p1:text="Tt"; p2:text="Tt"; reveal:num=1 [0..1]; dom:color="gold"; rec:color="lime"; title:text
- parts: grid, parent1, parent2

### sun
A glowing sun with a corona and soft rays: light energy for photosynthesis, the energy source of ecosystems.
- params: intensity:num=1 [0..2]; color:color="#ffd27a"
- parts: core, rays

### blob
A plain glowing organic blob or sphere: a placeholder body, a droplet, a food particle, a generic molecule or an egg. shape: sphere | blob | capsule | ring | cube.
- params: shape:enum="blob" {blob|sphere|capsule|ring|cube|disc}; color:color="cyan"; color2:color; glow:num=0.2 [0..2]; pattern:enum="none" {none|cells|stripes|noise|folds|dots}; translucent:bool=false; pulse:num=0 [0..2]; text:text
- parts: body

### cell
A eukaryotic cell (kind animal or plant) with every NCERT organelle as a named part. Animate cut 0→1 to open the membrane toward the camera; organelles 0 hides the inside; divide 0→1 pinches it in two.
- params: kind:enum="animal" {animal|plant}; cut:num=0 [0..1]; organelles:num=1 [0..1]; divide:num=0 [0..1]; color:color="#5fd9ff"; membrane:num=1 [0..1] (membrane visibility); stream:num=1 [0..3] (cytoplasmic movement)
- parts: membrane, cytoplasm, nucleus, nucleolus, nuclear_envelope, mitochondria, rough_er, smooth_er, golgi, ribosomes, lysosomes, centrioles, vesicles, vacuole, chloroplasts, cell_wall

### nucleus
A close-up nucleus: double envelope with pores, chromatin threads, nucleolus. cut opens it.
- params: cut:num=0 [0..1]; condense:num=0 [0..1] (chromatin coils tighter); color:color="#8f7bff"
- parts: envelope, pores, chromatin, nucleolus, nucleoplasm

### mitochondrion
A mitochondrion cut open: outer membrane, folded inner membrane (cristae), matrix with its own DNA and ribosomes. atp sets how fast golden ATP sparks stream out.
- params: cut:num=0.6 [0..1]; atp:num=0 [0..3]; color:color="#ff8a3c"
- parts: outer_membrane, inner_membrane, cristae, matrix, dna, intermembrane_space

### chloroplast
A chloroplast cut open: double envelope, stroma, stacks of thylakoids (grana) joined by stroma lamellae, starch grains. light 0→1 makes the thylakoids blaze as they catch light.
- params: cut:num=0.6 [0..1]; light:num=0 [0..1.5]; color:color="#3fe36a"
- parts: envelope, stroma, grana, thylakoid, lamellae, starch, dna

### membrane
A patch of the fluid-mosaic plasma membrane: phospholipid bilayer (heads and tails), channel and carrier proteins, cholesterol, glycoproteins. transport: diffusion | channel | pump | none; flow sets the traffic.
- params: transport:enum="channel" {none|diffusion|channel|pump}; flow:num=0 [0..3]; color:color="#3fe0ff"; particle:color="#ffd166"
- parts: bilayer, heads, tails, channel, pump, cholesterol, glycoprotein, outside, inside

### bacterium
A rod-shaped bacterium (prokaryote): capsule, cell wall, membrane, nucleoid DNA, plasmids, 70S ribosomes, pili and a spinning flagellum. divide 0→1 shows binary fission. shape: rod | coccus | spiral.
- params: shape:enum="rod" {rod|coccus|spiral}; divide:num=0 [0..1]; swim:num=1 [0..3]; cut:num=0.4 [0..1]; color:color="#7dff6b"
- parts: capsule, cell_wall, membrane, nucleoid, plasmids, ribosomes, flagellum, pili

### virus
A virus. kind: corona (spiky envelope), phage (bacteriophage T4: head, tail, tail fibres), hiv (envelope, conical capsid, RNA), tmv (rod of tobacco mosaic virus).
- params: kind:enum="corona" {corona|phage|hiv|tmv}; color:color; cut:num=0 [0..1]
- parts: capsid, genome, envelope, spikes, tail, tail_fibres

### mitosis
A dividing animal cell that plays the whole of mitosis as phase goes 0→5: 0 interphase, 1 prophase (chromatin condenses, envelope breaks), 2 metaphase (chromosomes on the equator, spindle attached), 3 anaphase (sister chromatids pulled to poles), 4 telophase (new nuclei), 5 cytokinesis (two daughter cells). Use with interact steps on phase.
- params: phase:num=0 [0..5]; pairs:num=2 [1..4] (homologous pairs (2 pairs = 4 chromosomes)); color:color="#5fd9ff"
- parts: membrane, nucleus, chromosomes, centromere, spindle, poles, equator, daughter_cells

### dna
A DNA double helix: two sugar-phosphate backbones and colour-coded base pairs (A–T red/yellow, G–C green/blue). unzip 0→1 opens it from the top like a zipper (helicase); copy 0→1 then builds new complementary strands on both halves (semi-conservative replication). bases shows letters.
- params: length:num=3.6 [1..10]; unzip:num=0 [0..1]; copy:num=0 [0..1]; spin:num=1 [0..4] (turning speed); letters:bool=false; seq:text; color:color="#7cc8ff"; vertical:bool=true
- parts: backbone, base_pairs, major_groove, fork, new_strand, top, bottom

### chromosome
A metaphase chromosome: two sister chromatids joined at the centromere, banded. condense 0→1 coils it from loose chromatin; split 0→1 pulls the chromatids apart. paired shows a homologous pair (one from each parent).
- params: condense:num=1 [0..1]; split:num=0 [0..1]; paired:bool=false; color:color="#ff4fd8"; color2:color="#3fe0ff"; centromere:enum="metacentric" {metacentric|submetacentric|acrocentric|telocentric}
- parts: chromatid, centromere, arm, telomere, homologue

### rna
A single-stranded mRNA with codons (A U G C bases). read 0→1 runs a ribosome along it building a chain of amino acid beads (translation). show_ribosome toggles the ribosome.
- params: seq:text="AUGGCCUUUGGAUAA"; read:num=0 [0..1]; show_ribosome:bool=true; letters:bool=true
- parts: mrna, codon, ribosome, polypeptide, trna

### protein
A folded protein shown as a chain of amino-acid beads; fold 0→1 folds it from a straight chain into a compact globule (primary → tertiary structure).
- params: fold:num=1 [0..1]; count:num=40 [8..120]; color:color="#ff6fa5"; helix:bool=true
- parts: chain, helix, globule

### enzyme
An enzyme with an active site and its substrate (lock and key / induced fit). bind 0→1 docks the substrate, react 0→1 splits it into two products that drift away.
- params: bind:num=0 [0..1]; react:num=0 [0..1]; color:color="#4f7bff"; substrate:color="#ffd166"; inhibitor:bool=false
- parts: enzyme, active_site, substrate, products, inhibitor

### atp
An ATP molecule: adenine, ribose and three phosphate groups. split 0→1 snaps off the last phosphate with a flash of energy (ATP → ADP + Pi).
- params: split:num=0 [0..1]; labels:bool=true
- parts: adenine, ribose, phosphates, last_phosphate

### molecule
A small ball-and-stick molecule: water, co2, o2, glucose (ring), amino_acid. Good for reactants and products.
- params: kind:enum="water" {water|co2|o2|glucose|amino_acid}; label:text
- parts: atoms, bonds

### heart
A beating human heart: four chambers (right atrium/ventricle blue, left atrium/ventricle red), valves, aorta, pulmonary artery, venae cavae, pulmonary veins. rate in beats per minute (0 stops); phase -1 runs automatically or set 0→1 to scrub the cardiac cycle (0–0.1 atrial systole, 0.12–0.42 ventricular systole, rest diastole); flow shows blood paths; cut opens the chambers.
- params: rate:num=72 [0..180]; phase:num=-1 [-1..1]; flow:num=0 [0..1]; cut:num=0 [0..1]; sound:bool=true
- parts: right_atrium, right_ventricle, left_atrium, left_ventricle, aorta, pulmonary_artery, vena_cava, pulmonary_veins, tricuspid_valve, bicuspid_valve, semilunar_valves, sa_node, av_node, septum

### lungs
Breathing lungs: trachea with cartilage rings, two bronchi, a branching bronchiole tree inside two translucent lungs, and the diaphragm. rate in breaths per minute; inhale -1 automatic or 0→1 manual; air shows air flowing in and out.
- params: rate:num=14 [0..40]; inhale:num=-1 [-1..1]; air:num=1 [0..1]; color:color="#ff8fb0"
- parts: trachea, bronchi, bronchioles, right_lung, left_lung, diaphragm, alveoli, pleura

### alveolus
A cluster of alveoli wrapped in capillaries: oxygen (bright cyan) diffuses from air into the blood, carbon dioxide (grey-violet) out. exchange sets the rate.
- params: exchange:num=1 [0..3]
- parts: alveolus, capillary, oxygen, carbon_dioxide, bronchiole

### neuron
A myelinated motor neuron: cell body (cyton) with nucleus and Nissl granules, dendrites, axon hillock, axon wrapped in myelin with nodes of Ranvier, branching axon terminals with synaptic knobs. fire = impulses per second; signal 0→1 moves one impulse by hand; myelin toggles saltatory conduction.
- params: fire:num=0 [0..4]; signal:num=-1 [-1..1]; myelin:bool=true; color:color="#ffd36b"; glow:color="#3fe0ff"
- parts: cell_body, nucleus, dendrites, axon_hillock, axon, myelin_sheath, node_of_ranvier, axon_terminals, schwann_cell

### synapse
A chemical synapse: the presynaptic knob with vesicles of neurotransmitter (acetylcholine), the synaptic cleft and the postsynaptic membrane with receptors. release 0→1 fuses vesicles and sends transmitter across; pulse repeats it automatically.
- params: release:num=0 [0..1]; pulse:num=0 [0..2]; color:color="#ffb52e"
- parts: presynaptic_knob, vesicles, synaptic_cleft, postsynaptic_membrane, receptors, neurotransmitter

### bloodcell
Blood cells. kind: rbc (biconcave red cell, no nucleus), wbc (neutrophil with lobed nucleus), lymphocyte, platelet, or mix (a crowd of all). count makes a cluster.
- params: kind:enum="rbc" {rbc|wbc|lymphocyte|platelet|mix}; count:num=1 [1..60]
- parts: rbc, wbc, lymphocyte, platelet, plasma

### vessel
A blood vessel cut lengthways with blood cells streaming through. kind: artery (thick muscular wall, pulses), vein (thin wall, valves), capillary (one cell thick).
- params: kind:enum="artery" {artery|vein|capillary}; flow:num=1 [0..3]; cut:num=0.55 [0..1]
- parts: wall, lumen, rbc, wbc, valve

### sarcomere
One sarcomere of skeletal muscle: Z lines, thin actin filaments, thick myosin filaments with heads (cross-bridges). contract 0→1 slides actin over myosin (sliding filament theory): Z lines move closer, H zone and I band shrink, A band stays the same.
- params: contract:num=0 [0..1]; cycle:num=0 [0..2] (contract and relax repeatedly)
- parts: z_line, actin, myosin, cross_bridges, h_zone, m_line, a_band, i_band

### organ
A single stylised organ. kind: brain, kidney, stomach, liver, eye, intestine, uterus. cut opens it (kidney, eye). Each kind has its own named parts.
- params: kind:enum="brain" {brain|kidney|stomach|liver|eye|intestine|uterus}; cut:num=0 [0..1]; color:color
- parts: cerebrum, cerebellum, medulla, hypothalamus, cortex, medulla_renal, pelvis, ureter, oesophagus, fundus, pylorus, duodenum, right_lobe, left_lobe, gall_bladder, cornea, iris, pupil, lens, retina, optic_nerve, sclera, small_intestine, large_intestine, appendix, uterus, fallopian_tubes, ovaries, cervix

### human
A glowing translucent human figure (a hologram) with the main organs inside as named parts: brain, heart, lungs, liver, stomach, kidneys, intestines, bladder. organs 0 hides the organs. Use to show where something is in the body.
- params: organs:num=1 [0..1]; color:color="#64c8ff"; pose:enum="stand" {stand|arms_out}
- parts: brain, heart, lungs, liver, stomach, kidneys, intestines, bladder, spine, head, chest, abdomen

### leaf
A single green leaf with midrib and veins; light 0→1 makes it glow as it photosynthesises and releases O₂ bubbles; stomata dots on the surface. sway makes it move in the breeze.
- params: light:num=0 [0..1.5]; sway:num=1 [0..3]; color:color="#5bd65b"
- parts: blade, midrib, petiole, stomata, tip

### plant
A whole flowering plant growing from soil: roots (with root hairs), stem, leaves, flower. grow 0→1 grows it from a seedling; water 0→1 shows water rising up the xylem; tall false makes a dwarf plant (Mendel). flower colour is set by flower.
- params: grow:num=1 [0..1]; water:num=0 [0..2]; tall:bool=true; flower:color="#b45cff"; leaves:num=6 [0..12]; roots:bool=true; pot:bool=false
- parts: root_system, root_hairs, stem, leaves, flower, node, soil

### flower
A bisexual flower in close-up: sepals (calyx), petals (corolla), stamens (filament + anther with pollen), and the pistil (stigma, style, ovary with ovules). open 0→1 blooms it; cut 0→1 slices it in half to show the ovary; pollen 0→1 releases pollen.
- params: open:num=1 [0..1]; cut:num=0 [0..1]; pollen:num=0 [0..2]; color:color="#ff6fa5"; petals:num=5 [3..12]
- parts: sepals, petals, stamen, anther, pollen, pistil, stigma, style, ovary, ovules, thalamus

### tree
A tree with trunk, branches and a canopy of leaves; season: green | autumn | bare. For ecosystems, forests and carbon stores.
- params: season:enum="green" {green|autumn|bare}; sway:num=1 [0..3]
- parts: trunk, canopy, roots

### pea
Garden peas (Mendel’s Pisum sativum): an open pod with seeds. color yellow | green; shape round | wrinkled. count = seeds.
- params: color:enum="yellow" {yellow|green}; shape:enum="round" {round|wrinkled}; count:num=6 [1..10]; pod:bool=true
- parts: pod, seeds

### seed
A dicot seed (like a bean) that can germinate: seed coat, two cotyledons, plumule and radicle. germinate 0→1 splits the coat, the radicle grows down and the shoot up.
- params: germinate:num=0 [0..1]; cut:num=0 [0..1]
- parts: seed_coat, cotyledons, plumule, radicle, hilum

### person
A scientist or historical figure shown as an elegant glowing bust (no likeness) on a plinth with a name plate: name, years, role. outfit: coat | robe | modern | monk. Use for Hooke, Mendel, Darwin, Watson & Crick, Rosalind Franklin, Harvey, etc.
- params: name:text="Scientist"; years:text; role:text; color:color="gold"; outfit:enum="coat" {coat|robe|modern|monk}; hair:enum="short" {short|long|wig|bald|bun}; beard:bool=false
- parts: head, bust, plate

### microscope
A microscope. style: hooke (17th-century brass compound microscope with oil lamp), leeuwenhoek (tiny single-lens plate), modern (light microscope with stage and lamp). glow lights the lamp.
- params: style:enum="hooke" {hooke|leeuwenhoek|modern}; glow:num=1 [0..2]
- parts: eyepiece, tube, objective, stage, lamp, specimen

### book
An old open book or manuscript with a title and a line of handwriting-style text on its pages (Micrographia 1665, Origin of Species 1859, Mendel’s paper 1866). open 0→1 opens it.
- params: title:text="Micrographia"; text:text; year:text; open:num=1 [0..1]; color:color="#7a2a20"
- parts: left_page, right_page, cover

### flask
Laboratory glassware with liquid. kind: flask (conical), beaker, swan_neck (Pasteur’s S-neck flask), test_tube, petri (dish with colonies), jar (Miller–Urey style sphere). level 0..1 fill, liquid colour, bubbles rate, boil.
- params: kind:enum="flask" {flask|beaker|swan_neck|test_tube|petri|jar}; level:num=0.5 [0..1]; liquid:color="#3fe0ff"; bubbles:num=0 [0..3]; colonies:num=0 [0..1] (growth in a petri dish or cloudiness of broth); label:text
- parts: glass, liquid, neck, colonies

### globe
The Earth as a glowing globe with procedural continents and an atmosphere, plus labelled pins at lat/lon: pins [{"lat":15,"lon":-90,"label":"Galápagos"}]. focus n turns pin n toward the camera; route draws a glowing arc through the pins in order (voyages).
- params: pins:json=[]; focus:num=0 [0..20]; route:num=0 [0..1]; spin:num=1 [0..4]; style:enum="earth" {earth|hologram|early_earth}
- parts: earth, atmosphere, <pin label>

### ship
A tall sailing ship on gentle swells (HMS Beagle, voyages of discovery). sails 0→1 raises the sails.
- params: sails:num=1 [0..1]; name:text; color:color="#7a5230"
- parts: hull, sails, masts

### building
A classical building with columns and a pediment (a university, academy, monastery, museum or temple). name shows on the frieze.
- params: name:text; color:color="#efe5d0"; columns:num=6 [2..10]
- parts: columns, pediment, steps

### scroll
An unrolling parchment scroll with a heading and text: a law, a declaration, a quotation, a historical source. open 0→1 unrolls it.
- params: title:text; text:text; open:num=1 [0..1]
- parts: parchment

## Aliases (type: preset)
fact→card, definition→card, note→card, list→card, heading→title, word→title, counter→number, stat→number, link→arrow, pointer→arrow, stream→flow, diffusion→flow, particles→flow, chart→graph, plot→graph, loop→cycle, krebs_cycle→cycle{"title":"Krebs cycle"}, calvin_cycle→cycle{"title":"Calvin cycle","items":["Carboxylation: CO₂ + RuBP","3-PGA","Reduction (ATP, NADPH)","G3P → sugar","Regeneration of RuBP"]}, chain→pathway, steps→pathway, food_chain→pathway, central_dogma→pathway{"items":["DNA","mRNA","Protein"]}, punnett_square→punnett, cross→punnett, sunlight→sun, light_source→sun, sphere→blob{"shape":"sphere"}, ball→blob{"shape":"sphere"}, droplet→blob{"shape":"sphere","color":"sky","translucent":true}, egg→blob{"shape":"sphere","color":"cream"}, animal_cell→cell{"kind":"animal"}, plant_cell→cell{"kind":"plant"}, eukaryotic_cell→cell, eukaryote→cell, mitochondria→mitochondrion, powerhouse→mitochondrion, chloroplasts→chloroplast, plastid→chloroplast, plasma_membrane→membrane, cell_membrane→membrane, lipid_bilayer→membrane, fluid_mosaic→membrane, bacteria→bacterium, prokaryote→bacterium, prokaryotic_cell→bacterium, e_coli→bacterium{"shape":"rod"}, coccus→bacterium{"shape":"coccus"}, coronavirus→virus{"kind":"corona"}, bacteriophage→virus{"kind":"phage"}, phage→virus{"kind":"phage"}, hiv→virus{"kind":"hiv"}, tmv→virus{"kind":"tmv"}, cell_division→mitosis, dividing_cell→mitosis, double_helix→dna, dna_replication→dna{"unzip":0.6}, gene→dna, chromosomes→chromosome, homologous_pair→chromosome{"paired":true}, chromatid→chromosome, mrna→rna, translation→rna, ribosome→rna{"seq":"AUGGCC","read":0.3}, polypeptide→protein, antibody→protein{"count":60}, active_site→enzyme, lock_and_key→enzyme, adp→atp{"split":1}, water→molecule{"kind":"water"}, co2→molecule{"kind":"co2"}, carbon_dioxide→molecule{"kind":"co2"}, oxygen→molecule{"kind":"o2"}, o2→molecule{"kind":"o2"}, glucose→molecule{"kind":"glucose"}, amino_acid→molecule{"kind":"amino_acid"}, human_heart→heart, lung→lungs, respiratory_system→lungs, alveoli→alveolus, gas_exchange→alveolus, nerve_cell→neuron, nerve_impulse→neuron{"fire":1}, motor_neuron→neuron, neuromuscular_junction→synapse, rbc→bloodcell{"kind":"rbc"}, red_blood_cell→bloodcell{"kind":"rbc"}, erythrocyte→bloodcell{"kind":"rbc"}, wbc→bloodcell{"kind":"wbc"}, white_blood_cell→bloodcell{"kind":"wbc"}, neutrophil→bloodcell{"kind":"wbc"}, lymphocyte→bloodcell{"kind":"lymphocyte"}, platelet→bloodcell{"kind":"platelet"}, blood→bloodcell{"kind":"mix","count":30}, blood_vessel→vessel, artery→vessel{"kind":"artery"}, vein→vessel{"kind":"vein"}, capillary→vessel{"kind":"capillary"}, muscle_fibre→sarcomere, myofibril→sarcomere, sliding_filament→sarcomere{"cycle":0.6}, brain→organ{"kind":"brain"}, kidney→organ{"kind":"kidney"}, stomach→organ{"kind":"stomach"}, liver→organ{"kind":"liver"}, eye→organ{"kind":"eye"}, intestine→organ{"kind":"intestine"}, uterus→organ{"kind":"uterus"}, human_eye→organ{"kind":"eye"}, intestines→organ{"kind":"intestine"}, female_reproductive_system→organ{"kind":"uterus"}, body→human, human_body→human, person_body→human, hologram→human, pea_plant→plant{"flower":"#b45cff"}, seedling→plant{"grow":0.3}, flowering_plant→plant, hibiscus→flower{"color":"#ff4a6a"}, pea_flower→flower{"color":"#b45cff"}, blossom→flower, forest→tree, peas→pea, pea_pod→pea, bean→seed, germination→seed{"germinate":0.6}, scientist→person, portrait→person, bust→person, historical_figure→person, hooke_microscope→microscope{"style":"hooke"}, light_microscope→microscope{"style":"modern"}, lens→microscope{"style":"leeuwenhoek"}, manuscript→book, paper→book, journal→book, document→book, beaker→flask{"kind":"beaker"}, test_tube→flask{"kind":"test_tube"}, petri_dish→flask{"kind":"petri"}, swan_neck_flask→flask{"kind":"swan_neck"}, labware→flask, glassware→flask, earth→globe, world→globe, planet→globe, hms_beagle→ship{"name":"HMS Beagle"}, boat→ship, monastery→building, university→building, museum→building, temple→building, parchment→scroll, quote→scroll, letter→scroll

## Worlds
- **void**: black fluorescence-microscope space; default for cells and molecules
- **cell**: inside the cytoplasm: teal haze with drifting granules
- **nucleus**: inside the nucleus: deep violet with chromatin haze
- **blood**: inside a blood vessel: dark red, pulsing
- **body**: clinical hologram of the human body: blue glow, grid floor
- **tissue**: living tissue: rose and plum haze
- **leaf**: inside a leaf: green glow with light from above
- **garden**: daylight outdoors on grass (gardens, fields, Mendel, pollination)
- **pond**: underwater in a pond or sea: teal light shafts, bubbles
- **lab**: a dark old laboratory with a wooden bench and a warm lamp (history experiments)
- **study**: a candlelit study or archive: sepia, old paper, a desk (history of science)
- **map**: a parchment map seen from above (journeys, places, hotspots)
- **space**: outer space with stars (origin of life, the biosphere, Earth)
- **ocean**: the open sea in daylight (voyages, islands, marine life)
- **soil**: underground in the soil: roots, microbes, decomposers
- **clinic**: a bright clean clinic or classroom (health, medicine, reproductive health)
