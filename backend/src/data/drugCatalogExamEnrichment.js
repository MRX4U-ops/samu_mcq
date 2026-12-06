const {
  EXACT_STANDALONE_CLASSIFICATIONS,
  EXACT_CLASSIFICATION_TREES,
} = require('./drugCatalogExactTrees');

// Applies Q21-50 step-by-step arrow MOAs, Q51-200 Remember mnemonics & clinical pearls,
// and syncs all new EXAM_ADDITION_SPECS drugIds into matching DRUG_CLASSIFICATIONS.
const MOA_FLOWS_BY_KEY = {
  "amoxicillin": {
    "questionNumber": 21,
    "rawTitle": "Amoxicillin",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. Used for susceptible respiratory, ENT and other bacterial infections."
    ]
  },
  "cephradine": {
    "questionNumber": 21,
    "rawTitle": "Cephradine",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. First-generation cephalosporin. Used for susceptible skin, respiratory and urinary tract infections."
    ]
  },
  "cefaclor": {
    "questionNumber": 21,
    "rawTitle": "Cefaclor",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. Second-generation cephalosporin. Used for susceptible respiratory, ear and urinary tract infections."
    ]
  },
  "cefixime": {
    "questionNumber": 22,
    "rawTitle": "Cefixime",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. Third-generation cephalosporin. Used for susceptible urinary and respiratory infections."
    ]
  },
  "cefepime": {
    "questionNumber": 22,
    "rawTitle": "Cefepime",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. Fourth-generation cephalosporin. Used for severe infections, including Pseudomonas and hospital-acquired infections."
    ]
  },
  "cefazolin": {
    "questionNumber": 22,
    "rawTitle": "Cefazolin",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. First-generation cephalosporin. Commonly used for surgical prophylaxis and susceptible skin infections."
    ]
  },
  "ceftriaxone": {
    "questionNumber": 23,
    "rawTitle": "Ceftriaxone",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. Third-generation cephalosporin. Used for meningitis, pneumonia, gonorrhoea and severe bacterial infections."
    ]
  },
  "cefadroxil": {
    "questionNumber": 23,
    "rawTitle": "Cefadroxil",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. First-generation cephalosporin. Used for susceptible skin, throat and urinary tract infections."
    ]
  },
  "oxacillin": {
    "questionNumber": 23,
    "rawTitle": "Oxacillin",
    "steps": [
      "Resists hydrolysis by staphylococcal penicillinase",
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. Penicillinase-resistant penicillin. Used mainly for methicillin-susceptible Staphylococcus aureus (MSSA)."
    ]
  },
  "ciprofloxacin": {
    "questionNumber": 24,
    "rawTitle": "Ciprofloxacin",
    "steps": [
      "Traps bacterial DNA gyrase and topoisomerase IV on cleaved DNA",
      "Prevents the enzymes from resealing DNA breaks",
      "Disrupts replication and separation of bacterial chromosomes",
      "Accumulated DNA damage kills susceptible bacteria",
      "Net effect: Fluoroquinolone antibiotic. Used for susceptible urinary, gastrointestinal and other bacterial infections."
    ]
  },
  "azithromycin": {
    "questionNumber": 24,
    "rawTitle": "Azithromycin",
    "steps": [
      "Binds to 23S rRNA in the bacterial 50S ribosomal subunit",
      "Interferes with translocation and elongation of the growing peptide",
      "Reduces production of proteins needed for bacterial growth",
      "Usually suppresses bacterial multiplication",
      "Net effect: Macrolide antibiotic. Used for respiratory infections and infections caused by atypical organisms."
    ]
  },
  "doxycycline": {
    "questionNumber": 24,
    "rawTitle": "Doxycycline",
    "steps": [
      "Acts on 30S ribosomal subunit",
      "Prevents binding of aminoacyl-tRNA to the A-site",
      "Inhibits bacterial protein synthesis",
      "Bacterial growth and multiplication are inhibited",
      "Net effect: Tetracycline antibiotic. Used for acne, chlamydia, rickettsial infections and atypical infections."
    ]
  },
  "clindamycin": {
    "questionNumber": 25,
    "rawTitle": "Clindamycin",
    "steps": [
      "Binds to 23S rRNA in the bacterial 50S ribosomal subunit",
      "Interferes with elongation of the growing peptide chain",
      "Reduces synthesis of proteins needed for growth",
      "Usually suppresses bacterial multiplication",
      "Net effect: Lincosamide antibiotic. Used for anaerobic infections and skin and soft-tissue infections."
    ]
  },
  "imipenem": {
    "questionNumber": 25,
    "rawTitle": "Imipenem",
    "steps": [
      "Binds to penicillin-binding proteins (PBPs) in susceptible bacteria",
      "Inhibits the transpeptidase activity of these enzymes",
      "Prevents cross-linking of peptidoglycan strands in the growing cell wall",
      "The weakened wall loses structural strength and the bacterium can lyse",
      "Net effect: Bactericidal. Carbapenem antibiotic. Used for severe infections caused by susceptible bacteria."
    ]
  },
  "moxifloxacin": {
    "questionNumber": 25,
    "rawTitle": "Moxifloxacin",
    "steps": [
      "Traps bacterial DNA gyrase and topoisomerase IV on cleaved DNA",
      "Prevents the enzymes from resealing DNA breaks",
      "Disrupts replication and separation of bacterial chromosomes",
      "Accumulated DNA damage kills susceptible bacteria",
      "Net effect: Fluoroquinolone antibiotic. Used mainly for community-acquired pneumonia and other susceptible infections."
    ]
  },
  "gentamicin": {
    "questionNumber": 26,
    "rawTitle": "Gentamicin",
    "steps": [
      "Acts on 30S ribosomal subunit",
      "Binds irreversibly to the 30S subunit",
      "Inhibits initiation of protein synthesis and causes mRNA misreading",
      "Formation of abnormal proteins → bacterial cell death",
      "Net effect: Aminoglycoside antibiotic. Used for serious gram-negative bacterial infections."
    ]
  },
  "co-trimoxazole": {
    "questionNumber": 26,
    "rawTitle": "Co-trimoxazole (Sulfamethoxazole + Trimethoprim)",
    "steps": [
      "Acts on bacterial folic acid synthesis pathway",
      "Sulfamethoxazole inhibits dihydropteroate synthase (DHPS)",
      "Trimethoprim inhibits dihydrofolate reductase (DHFR)",
      "Sequential blockade of folic acid synthesis",
      "Reduced tetrahydrofolate → impaired DNA synthesis",
      "Net effect: Used for susceptible urinary tract infections, Pneumocystis jirovecii pneumonia and certain bacterial infections."
    ]
  },
  "vancomycin": {
    "questionNumber": 26,
    "rawTitle": "Vancomycin",
    "steps": [
      "Binds to the D-Ala-D-Ala end of peptidoglycan precursors",
      "Blocks access to these substrates during cell-wall assembly",
      "Inhibits addition of new glycan strands and their cross-linking",
      "Weakens the growing cell wall of susceptible Gram-positive bacteria",
      "Net effect: Glycopeptide antibiotic. Used for serious gram-positive infections, including MRSA."
    ]
  },
  "ketoconazole": {
    "questionNumber": 27,
    "rawTitle": "Ketoconazole",
    "steps": [
      "Acts on fungal lanosterol 14-alpha-demethylase (CYP450 enzyme)",
      "Inhibits conversion of lanosterol into ergosterol",
      "Decreases ergosterol synthesis in fungal cell membrane",
      "Disrupts fungal cell-membrane structure and function",
      "Net effect: Azole antifungal. Used for susceptible fungal infections."
    ]
  },
  "acyclovir": {
    "questionNumber": 27,
    "rawTitle": "Acyclovir",
    "steps": [
      "Viral thymidine kinase adds the first phosphate in infected cells",
      "Host kinases form acyclovir triphosphate",
      "Viral DNA polymerase incorporates the analogue into growing DNA",
      "The analogue lacks the 3′-OH needed to add the next nucleotide",
      "Viral DNA chains terminate",
      "Net effect: Antiviral drug. Used for herpes simplex and varicella-zoster infections."
    ]
  },
  "albendazole": {
    "questionNumber": 27,
    "rawTitle": "Albendazole",
    "steps": [
      "Acts on beta-tubulin of parasites",
      "Inhibits microtubule polymerization",
      "Reduces glucose uptake and depletes glycogen stores",
      "Causes energy depletion and death of the parasite",
      "Net effect: Anthelmintic drug. Used for intestinal and tissue helminth infections."
    ]
  },
  "amantadine": {
    "questionNumber": 28,
    "rawTitle": "Amantadine",
    "steps": [
      "Blocks the M2 proton channel of susceptible influenza A virus",
      "Limits proton entry into the virus particle after endocytosis",
      "Prevents the acidification needed for uncoating",
      "Viral genetic material fails to enter the replication pathway",
      "Net effect: Inhibits uncoating of susceptible influenza A virus."
    ]
  },
  "flucytosine": {
    "questionNumber": 28,
    "rawTitle": "Flucytosine",
    "steps": [
      "Enters susceptible fungi through cytosine permease",
      "Fungal cytosine deaminase converts it to 5-fluorouracil (5-FU)",
      "One metabolite inhibits thymidylate synthase and reduces DNA synthesis",
      "Another metabolite is incorporated into RNA and disrupts its function",
      "Impaired nucleic acid function limits fungal growth",
      "Net effect: Antifungal drug. Used especially in combination therapy for serious Candida and Cryptococcus infections."
    ]
  },
  "amphotericin b": {
    "questionNumber": 28,
    "rawTitle": "Amphotericin B",
    "steps": [
      "Acts on ergosterol in fungal cell membrane",
      "Binds to ergosterol and forms membrane pores",
      "Causes leakage of potassium and other intracellular contents",
      "Disrupts fungal cell membrane → fungal cell death",
      "Net effect: Polyene antifungal. Used for severe systemic fungal infections."
    ]
  },
  "isoniazid": {
    "questionNumber": 29,
    "rawTitle": "Isoniazid (INH)",
    "steps": [
      "Activated by bacterial catalase-peroxidase enzyme (KatG)",
      "Active metabolite inhibits enoyl-ACP reductase (InhA)",
      "Inhibits mycolic acid synthesis",
      "Prevents formation of mycobacterial cell wall",
      "Net effect: Antitubercular drug. Used in treatment and prevention of tuberculosis."
    ]
  },
  "valacyclovir": {
    "questionNumber": 29,
    "rawTitle": "Valacyclovir",
    "steps": [
      "Prodrug converted into acyclovir in the body",
      "Acyclovir is activated by viral thymidine kinase",
      "Converted into acyclovir triphosphate",
      "Inhibits viral DNA polymerase and causes DNA chain termination",
      "Stops viral DNA replication",
      "Net effect: Antiviral drug. Used for herpes simplex and varicella-zoster infections."
    ]
  },
  "niclosamide": {
    "questionNumber": 29,
    "rawTitle": "Niclosamide",
    "steps": [
      "Acts on mitochondria of tapeworms",
      "Uncouples oxidative phosphorylation",
      "Reduces ATP production",
      "Causes energy depletion and death of the parasite",
      "Net effect: Anthelmintic drug. Used for intestinal tapeworm infections."
    ]
  },
  "rifampicin": {
    "questionNumber": 30,
    "rawTitle": "Rifampicin",
    "steps": [
      "Binds to the β subunit of bacterial DNA-dependent RNA polymerase",
      "Blocks extension of very short RNA transcripts",
      "Reduces synthesis of bacterial RNA and the proteins encoded by it",
      "Susceptible mycobacteria lose essential cellular functions",
      "Net effect: Antitubercular antibiotic. Used in tuberculosis and other susceptible bacterial infections."
    ]
  },
  "griseofulvin": {
    "questionNumber": 30,
    "rawTitle": "Griseofulvin",
    "steps": [
      "Acts on fungal microtubules",
      "Binds to fungal tubulin and disrupts mitotic spindle formation",
      "Inhibits fungal mitosis and cell division",
      "Prevents growth of dermatophytes",
      "Net effect: Antifungal drug. Used for dermatophyte infections of skin, hair and nails."
    ]
  },
  "metronidazole": {
    "questionNumber": 30,
    "rawTitle": "Metronidazole",
    "steps": [
      "Acts inside anaerobic bacteria and certain protozoa",
      "Reduced by microbial electron-transport proteins",
      "Forms reactive nitro-radical metabolites",
      "Damages DNA and inhibits nucleic acid synthesis",
      "Causes microbial cell death",
      "Net effect: Used for anaerobic bacterial infections and protozoal infections such as amoebiasis and giardiasis."
    ]
  },
  "nystatin": {
    "questionNumber": 31,
    "rawTitle": "Nystatin",
    "steps": [
      "Binds to ergosterol in the fungal cell membrane",
      "Forms membrane pores → leakage of intracellular ions and contents",
      "Disrupts membrane integrity and fungal cell function",
      "Ion leakage disrupts the gradients needed for normal cell function",
      "Net effect: Fungicidal against susceptible fungi. Used mainly for topical/oral Candida infections."
    ]
  },
  "pyrazinamide": {
    "questionNumber": 31,
    "rawTitle": "Pyrazinamide",
    "steps": [
      "Enters Mycobacterium tuberculosis as a prodrug",
      "Mycobacterial pyrazinamidase (PncA) converts it to pyrazinoic acid",
      "Proposed downstream effects include disruption of coenzyme A metabolism and cell-envelope stress responses",
      "The precise downstream mechanism remains uncertain",
      "Net effect: Contributes to the activity of combination therapy against tuberculosis."
    ]
  },
  "ribavirin": {
    "questionNumber": 31,
    "rawTitle": "Ribavirin",
    "steps": [
      "Host enzymes convert this nucleoside analogue to phosphorylated metabolites",
      "One metabolite can inhibit IMP dehydrogenase, lowering cellular GTP",
      "In some viruses, incorporation into viral RNA can increase copying errors",
      "The contribution of each pathway depends on the virus",
      "Net effect: Reduces replication of susceptible viruses. The dominant mechanism varies by virus."
    ]
  },
  "zidovudine": {
    "questionNumber": 32,
    "rawTitle": "Zidovudine (AZT)",
    "steps": [
      "Thymidine nucleoside analogue; activated by host-cell kinases to triphosphate",
      "Competes with thymidine triphosphate for HIV reverse transcriptase",
      "Incorporation causes DNA-chain termination",
      "The analogue lacks a 3′-OH group required to attach the next nucleotide",
      "Net effect: Inhibits HIV replication."
    ]
  },
  "fluconazole": {
    "questionNumber": 32,
    "rawTitle": "Fluconazole",
    "steps": [
      "Inhibits fungal cytochrome P450 enzyme lanosterol 14-α-demethylase (CYP51)",
      "Blocks conversion of lanosterol to ergosterol",
      "Abnormal methylated sterols accumulate as ergosterol levels fall",
      "Disrupts fungal cell-membrane synthesis and function",
      "Net effect: Inhibits growth of susceptible fungi."
    ]
  },
  "ethambutol": {
    "questionNumber": 32,
    "rawTitle": "Ethambutol",
    "steps": [
      "Inhibits mycobacterial arabinosyl transferases (Emb proteins)",
      "Prevents formation of arabinogalactan in the mycobacterial cell wall",
      "Reduced arabinogalactan disrupts the scaffold that anchors mycolic acids",
      "Weakens cell-wall structure and increases permeability",
      "Net effect: Bacteriostatic antitubercular drug used in combination therapy."
    ]
  },
  "ritonavir": {
    "questionNumber": 33,
    "rawTitle": "Ritonavir",
    "steps": [
      "Inhibits HIV protease",
      "Prevents cleavage of viral Gag and Gag-Pol polyproteins",
      "New virus particles remain immature and noninfectious",
      "Net effect: Inhibits HIV maturation. Also inhibits human CYP3A, slowing the metabolism of selected coadministered drugs."
    ]
  },
  "ganciclovir": {
    "questionNumber": 33,
    "rawTitle": "Ganciclovir",
    "steps": [
      "CMV UL97 kinase adds the first phosphate in infected cells",
      "Host kinases form ganciclovir triphosphate",
      "The active metabolite competes with a natural nucleotide for viral DNA polymerase",
      "Incorporation of the analogue interferes with viral DNA elongation",
      "Net effect: Inhibits replication of CMV and other susceptible herpesviruses."
    ]
  },
  "chloramphenicol": {
    "questionNumber": 33,
    "rawTitle": "Chloramphenicol",
    "steps": [
      "Binds to the 50S ribosomal subunit (23S rRNA)",
      "Inhibits peptidyl transferase activity",
      "Prevents peptide-bond formation and bacterial protein synthesis",
      "Ribosomes cannot extend the peptide chain normally",
      "Net effect: Usually bacteriostatic against susceptible bacteria."
    ]
  },
  "linezolid": {
    "questionNumber": 34,
    "rawTitle": "Linezolid",
    "steps": [
      "Binds to 23S rRNA of the 50S ribosomal subunit",
      "Prevents formation of the 70S initiation complex",
      "Inhibits initiation of bacterial protein synthesis",
      "The ribosome cannot assemble correctly on mRNA to begin translation",
      "Net effect: Mainly bacteriostatic against Gram-positive bacteria. Active against MRSA and VRE."
    ]
  },
  "terbinafine": {
    "questionNumber": 34,
    "rawTitle": "Terbinafine",
    "steps": [
      "Inhibits fungal squalene epoxidase",
      "Blocks conversion of squalene to squalene epoxide → decreases ergosterol synthesis",
      "Squalene accumulation contributes to fungal injury",
      "Squalene accumulates and fungal cell membrane is disrupted",
      "Net effect: Fungicidal against dermatophytes. Used for skin and nail infections."
    ]
  },
  "streptomycin": {
    "questionNumber": 34,
    "rawTitle": "Streptomycin",
    "steps": [
      "Aminoglycoside that binds irreversibly to the 30S ribosomal subunit",
      "Disrupts initiation and causes misreading of mRNA",
      "Produces abnormal proteins and inhibits bacterial protein synthesis",
      "Faulty translation compromises normal bacterial cell function",
      "Net effect: Bactericidal. Used in selected infections including tuberculosis."
    ]
  },
  "zanamivir": {
    "questionNumber": 35,
    "rawTitle": "Zanamivir",
    "steps": [
      "Inhibits influenza neuraminidase",
      "Prevents cleavage of sialic acid from host-cell surfaces",
      "Without sialic acid cleavage, new virions remain attached or clump together",
      "Blocks release and spread of newly formed influenza virions",
      "Net effect: Inhibits influenza A and B virus release."
    ]
  },
  "voriconazole": {
    "questionNumber": 35,
    "rawTitle": "Voriconazole",
    "steps": [
      "Inhibits fungal CYP450 enzyme lanosterol 14-α-demethylase (CYP51)",
      "Blocks ergosterol synthesis and causes abnormal sterol accumulation",
      "Disrupts fungal cell-membrane structure and function",
      "The change in sterol composition impairs membrane-dependent processes",
      "Net effect: Broad-spectrum triazole antifungal. Important for invasive aspergillosis."
    ]
  },
  "pyrantel pamoate": {
    "questionNumber": 35,
    "rawTitle": "Pyrantel pamoate",
    "steps": [
      "Causes persistent activation of nicotinic acetylcholine receptors at the nematode neuromuscular junction",
      "Produces depolarizing neuromuscular blockade and spastic paralysis",
      "Sustained contraction prevents the worm from maintaining its position in the gut",
      "Paralyzed worms are expelled by intestinal peristalsis",
      "Net effect: Anthelmintic used for pinworm, roundworm and hookworm infections."
    ]
  },
  "foscarnet": {
    "questionNumber": 36,
    "rawTitle": "Foscarnet",
    "steps": [
      "Acts directly as an inorganic pyrophosphate analogue",
      "Binds the pyrophosphate site of viral DNA polymerase",
      "Interferes with pyrophosphate release during nucleotide addition",
      "Inhibits elongation of the viral DNA chain",
      "Net effect: Inhibits replication of CMV and acyclovir-resistant herpes simplex virus."
    ]
  },
  "caspofungin": {
    "questionNumber": 36,
    "rawTitle": "Caspofungin",
    "steps": [
      "Inhibits β-(1,3)-D-glucan synthase",
      "Prevents synthesis of β-(1,3)-D-glucan in the fungal cell wall",
      "The loss of structural glucan leaves the wall less able to withstand osmotic stress",
      "Weakens the cell wall → osmotic instability and cell lysis",
      "Net effect: Echinocandin antifungal. Fungicidal against Candida and fungistatic against Aspergillus."
    ]
  },
  "lamivudine": {
    "questionNumber": 36,
    "rawTitle": "Lamivudine (3TC)",
    "steps": [
      "Cytidine nucleoside analogue; activated to triphosphate by cellular kinases",
      "Competes for HIV reverse transcriptase and HBV DNA polymerase",
      "The incorporated analogue lacks a 3′-OH group for further chain extension",
      "Incorporation causes DNA-chain termination",
      "Net effect: Inhibits HIV and hepatitis B virus replication."
    ]
  },
  "oseltamivir": {
    "questionNumber": 37,
    "rawTitle": "Oseltamivir",
    "steps": [
      "Prodrug converted to active oseltamivir carboxylate",
      "Inhibits influenza neuraminidase",
      "Prevents neuraminidase from cleaving terminal sialic acid residues",
      "Prevents release of newly formed virions from infected cells",
      "Net effect: Inhibits influenza A and B virus spread."
    ]
  },
  "amikacin": {
    "questionNumber": 37,
    "rawTitle": "Amikacin",
    "steps": [
      "Aminoglycoside that binds irreversibly to the 30S ribosomal subunit",
      "Inhibits initiation and causes misreading of mRNA",
      "Abnormal proteins are produced → bacterial cell damage",
      "Faulty translation contributes to loss of bacterial viability",
      "Net effect: Bactericidal. Used for serious infections caused by susceptible aerobic Gram-negative bacteria."
    ]
  },
  "didanosine": {
    "questionNumber": 37,
    "rawTitle": "Didanosine (ddI)",
    "steps": [
      "Purine nucleoside analogue; converted intracellularly to active ddATP",
      "Competes with natural nucleotides for HIV reverse transcriptase",
      "The incorporated analogue lacks a 3′-OH group for further chain extension",
      "Incorporation causes DNA-chain termination",
      "Net effect: Inhibits HIV replication. Older antiretroviral with limited current use."
    ]
  },
  "methacholine": {
    "questionNumber": 38,
    "rawTitle": "Methacholine",
    "steps": [
      "Directly stimulates muscarinic acetylcholine receptors, mainly M3 in bronchial smooth muscle",
      "Activates Gq → phospholipase C → IP3/Ca²⁺ increase",
      "Raised intracellular calcium activates the contractile machinery",
      "Causes bronchial smooth-muscle contraction",
      "Net effect: Produces bronchoconstriction. Used in bronchial challenge testing."
    ]
  },
  "atropine": {
    "questionNumber": 38,
    "rawTitle": "Atropine",
    "steps": [
      "Competitive antagonist at muscarinic acetylcholine receptors (M1–M5)",
      "Blocks parasympathetic actions of acetylcholine at effector organs",
      "Cardiac M₂ blockade reduces vagal slowing of the sinoatrial node",
      "Reduces secretions and vagal effects; increases heart rate and causes mydriasis",
      "Net effect: Antimuscarinic. Used in symptomatic bradycardia and organophosphate poisoning."
    ]
  },
  "alprazolam": {
    "questionNumber": 38,
    "rawTitle": "Alprazolam",
    "steps": [
      "Binds to benzodiazepine site on GABA-A receptor",
      "Enhances GABA-mediated chloride-channel opening frequency in presence of GABA",
      "Increases neuronal hyperpolarization and inhibits neuronal firing",
      "Enhanced inhibitory signalling reduces excitability in anxiety-related circuits",
      "Net effect: Anxiolytic, sedative and anticonvulsant effects."
    ]
  },
  "bethanechol": {
    "questionNumber": 39,
    "rawTitle": "Bethanechol",
    "steps": [
      "Direct muscarinic receptor agonist, mainly M3",
      "Activates Gq → IP3/Ca²⁺ signalling in smooth muscle",
      "Contracts detrusor muscle and increases gastrointestinal motility",
      "Higher detrusor tone helps the bladder initiate and sustain emptying",
      "Net effect: Promotes bladder emptying in selected cases of urinary retention."
    ]
  },
  "methyldopa": {
    "questionNumber": 39,
    "rawTitle": "Methyldopa",
    "steps": [
      "Converted in the CNS to α-methylnorepinephrine",
      "Acts as a central α2-adrenergic agonist",
      "Reduces sympathetic outflow from the vasomotor centre",
      "Lower sympathetic tone decreases arteriolar constriction",
      "Net effect: Decreases peripheral vascular resistance and blood pressure. Used in hypertension, including pregnancy."
    ]
  },
  "prazosin": {
    "questionNumber": 39,
    "rawTitle": "Prazosin",
    "steps": [
      "Selectively blocks postsynaptic α1-adrenergic receptors",
      "Prevents norepinephrine-mediated vasoconstriction",
      "Relaxes arteriolar and venous smooth muscle",
      "Arteriolar dilation reduces systemic vascular resistance",
      "Net effect: Decreases peripheral resistance and blood pressure."
    ]
  },
  "salmeterol": {
    "questionNumber": 40,
    "rawTitle": "Salmeterol",
    "steps": [
      "Long-acting selective β2-adrenergic receptor agonist",
      "Activates Gs → increases adenylyl cyclase activity and cAMP",
      "cAMP-dependent signalling decreases smooth-muscle contraction",
      "Relaxes bronchial smooth muscle",
      "Net effect: Long-acting bronchodilation. Used for asthma only with inhaled corticosteroid and in COPD."
    ]
  },
  "succinylcholine": {
    "questionNumber": 40,
    "rawTitle": "Succinylcholine",
    "steps": [
      "Depolarizing neuromuscular blocker; acts as nicotinic Nm receptor agonist",
      "Causes persistent end-plate depolarization (phase I block)",
      "Initial depolarization may cause brief fasciculations before paralysis",
      "Sustained depolarization inactivates voltage-gated Na⁺ channels → flaccid paralysis",
      "Net effect: Produces brief paralysis for rapid sequence intubation and procedures."
    ]
  },
  "escitalopram": {
    "questionNumber": 40,
    "rawTitle": "Escitalopram",
    "steps": [
      "Selectively inhibits the serotonin transporter (SERT)",
      "Reduces reuptake of serotonin into presynaptic neurons",
      "Increases serotonin availability in the synaptic cleft",
      "Greater serotonin availability enhances serotonergic transmission",
      "Net effect: SSRI antidepressant and anxiolytic."
    ]
  },
  "metoprolol": {
    "questionNumber": 41,
    "rawTitle": "Metoprolol",
    "steps": [
      "Selectively blocks β1-adrenergic receptors at usual doses",
      "Reduces cAMP and calcium entry in cardiac cells",
      "Decreases heart rate, contractility and renin release",
      "Lower heart rate and contractility reduce myocardial oxygen demand",
      "Net effect: Lowers blood pressure and myocardial oxygen demand."
    ]
  },
  "haloperidol": {
    "questionNumber": 41,
    "rawTitle": "Haloperidol",
    "steps": [
      "Potent antagonist of dopamine D2 receptors in the CNS",
      "Reduces dopaminergic transmission in mesolimbic pathways",
      "Also blocks D2 receptors in nigrostriatal and tuberoinfundibular pathways",
      "Net effect: Antipsychotic effect. May cause extrapyramidal symptoms and hyperprolactinaemia."
    ]
  },
  "pilocarpine": {
    "questionNumber": 41,
    "rawTitle": "Pilocarpine",
    "steps": [
      "Direct muscarinic receptor agonist, mainly M3",
      "Stimulates salivary and lacrimal glands; contracts ciliary muscle and sphincter pupillae",
      "Increases aqueous-humour outflow through trabecular meshwork",
      "Greater trabecular outflow reduces intraocular pressure",
      "Net effect: Treats dry mouth and can lower intraocular pressure in glaucoma."
    ]
  },
  "mecamylamine": {
    "questionNumber": 42,
    "rawTitle": "Mecamylamine",
    "steps": [
      "Ganglionic nicotinic (Nn) receptor antagonist",
      "Blocks transmission through autonomic ganglia",
      "Reduces both sympathetic and parasympathetic ganglionic activity",
      "Reduced ganglionic output alters autonomic control of target organs",
      "Net effect: Produces autonomic blockade. Rarely used clinically today."
    ]
  },
  "clonidine": {
    "questionNumber": 42,
    "rawTitle": "Clonidine",
    "steps": [
      "Central α2-adrenergic receptor agonist (also imidazoline I1 activity)",
      "Inhibits sympathetic outflow from the brainstem",
      "Reduces peripheral vascular resistance, heart rate and renin release",
      "Reduced sympathetic drive lowers cardiac output and vascular tone",
      "Net effect: Lowers blood pressure."
    ]
  },
  "imipramine": {
    "questionNumber": 42,
    "rawTitle": "Imipramine",
    "steps": [
      "Inhibits the norepinephrine and serotonin transporters (NET and SERT)",
      "Slows the return of these neurotransmitters to presynaptic neurons",
      "Raises norepinephrine and serotonin levels in the synaptic cleft",
      "Repeated treatment modifies monoamine signalling linked to mood",
      "Net effect: Antidepressant. Adverse effects reflect anticholinergic, sedative and α1-blocking actions."
    ]
  },
  "rivastigmine": {
    "questionNumber": 43,
    "rawTitle": "Rivastigmine",
    "steps": [
      "Reversibly inhibits acetylcholinesterase and butyrylcholinesterase",
      "Slows breakdown of acetylcholine in the CNS",
      "Increases cholinergic transmission",
      "Acetylcholine remains available longer at central synapses",
      "Net effect: Symptomatic treatment of dementia in Alzheimer’s disease and Parkinson’s disease."
    ]
  },
  "lorazepam": {
    "questionNumber": 43,
    "rawTitle": "Lorazepam",
    "steps": [
      "Binds to benzodiazepine site on GABA-A receptor",
      "Enhances GABA action by increasing frequency of chloride-channel opening",
      "Greater GABA-mediated chloride conductance makes firing less likely",
      "Increases neuronal inhibition",
      "Net effect: Anxiolytic, sedative, anticonvulsant and muscle-relaxant effects."
    ]
  },
  "amitriptyline": {
    "questionNumber": 43,
    "rawTitle": "Amitriptyline",
    "steps": [
      "Inhibits the serotonin and norepinephrine transporters (SERT and NET)",
      "Slows presynaptic reuptake of both neurotransmitters",
      "Raises synaptic serotonin and norepinephrine",
      "These pathways are involved in mood and descending pain control",
      "Net effect: Antidepressant. Also used for neuropathic pain."
    ]
  },
  "timolol": {
    "questionNumber": 44,
    "rawTitle": "Timolol",
    "steps": [
      "Non-selective β1- and β2-adrenergic receptor antagonist",
      "Blocks β-receptors in the ciliary epithelium",
      "Reduces aqueous-humour production",
      "Reduced fluid formation lowers pressure inside the eye",
      "Net effect: Lowers intraocular pressure in glaucoma."
    ]
  },
  "neostigmine": {
    "questionNumber": 44,
    "rawTitle": "Neostigmine",
    "steps": [
      "Reversibly inhibits acetylcholinesterase",
      "Prevents breakdown of acetylcholine at neuromuscular junctions",
      "Increases acetylcholine at nicotinic receptors → improves neuromuscular transmission",
      "More acetylcholine can compete with nondepolarizing blockers at muscle receptors",
      "Net effect: Used in myasthenia gravis and reversal of non-depolarizing neuromuscular blockade."
    ]
  },
  "olanzapine": {
    "questionNumber": 44,
    "rawTitle": "Olanzapine",
    "steps": [
      "Antagonizes several central receptors, including dopamine D₂ and serotonin 5-HT₂A",
      "D₂ blockade reduces dopamine signalling in pathways associated with psychosis",
      "5-HT₂A blockade alters serotonergic modulation of dopamine pathways",
      "The combined receptor effects contribute to antipsychotic activity",
      "Net effect: Antipsychotic. May cause sedation, weight gain and metabolic effects."
    ]
  },
  "terbutaline": {
    "questionNumber": 45,
    "rawTitle": "Terbutaline",
    "steps": [
      "Selective β2-adrenergic receptor agonist",
      "Activates Gs → increases cAMP in bronchial smooth muscle",
      "Higher cAMP reduces smooth-muscle contractile activity",
      "Relaxes bronchial smooth muscle and inhibits uterine contractions",
      "Net effect: Bronchodilator. May be used short-term for selected obstetric indications."
    ]
  },
  "epinephrine": {
    "questionNumber": 45,
    "rawTitle": "Epinephrine (Adrenaline)",
    "steps": [
      "Stimulates α1, α2, β1 and β2 adrenergic receptors",
      "α1: vasoconstriction; β1: increased heart rate and contractility; β2: bronchodilation",
      "Produces coordinated cardiovascular and respiratory effects",
      "In anaphylaxis, vasoconstriction supports blood pressure while bronchodilation improves airflow",
      "Net effect: Used in anaphylaxis and cardiac arrest."
    ]
  },
  "chlorpromazine": {
    "questionNumber": 45,
    "rawTitle": "Chlorpromazine",
    "steps": [
      "Blocks dopamine D₂ receptors in the central nervous system",
      "Reduces dopamine signalling in mesolimbic pathways",
      "D₂ blockade in the chemoreceptor trigger zone also suppresses emetic signalling",
      "Additional H₁ and α₁ blockade contributes to sedation and orthostatic hypotension",
      "Net effect: Antipsychotic and antiemetic effects. May cause sedation, hypotension and extrapyramidal effects."
    ]
  },
  "heparin": {
    "questionNumber": 46,
    "rawTitle": "Heparin",
    "steps": [
      "Unfractionated heparin binds antithrombin through a specific pentasaccharide sequence",
      "The activated antithrombin inactivates factor Xa more rapidly",
      "Longer heparin chains also bring antithrombin and thrombin (factor IIa) together",
      "Less active thrombin is available to convert fibrinogen to fibrin",
      "Net effect: Anticoagulant effect reduces formation and extension of fibrin clots."
    ]
  },
  "spironolactone": {
    "questionNumber": 46,
    "rawTitle": "Spironolactone",
    "steps": [
      "Competitive antagonist of aldosterone at mineralocorticoid receptors in collecting ducts",
      "Decreases synthesis/activity of epithelial Na⁺ channels and Na⁺/K⁺-ATPase",
      "Reduced sodium uptake decreases the driving force for potassium secretion",
      "Increases sodium and water excretion while retaining potassium",
      "Net effect: Potassium-sparing diuretic. Reduces effects of aldosterone."
    ]
  },
  "trimetazidine": {
    "questionNumber": 46,
    "rawTitle": "Trimetazidine",
    "steps": [
      "Is proposed to partially reduce myocardial fatty-acid oxidation",
      "May shift energy production toward glucose oxidation",
      "Glucose oxidation yields more ATP per unit of oxygen consumed",
      "This may help preserve energy production during ischaemia. The exact target remains debated.",
      "Net effect: Metabolic antianginal effect in chronic stable angina."
    ]
  },
  "amlodipine": {
    "questionNumber": 47,
    "rawTitle": "Amlodipine",
    "steps": [
      "Blocks L-type voltage-gated calcium channels, mainly in vascular smooth muscle",
      "Reduces calcium entry → relaxes arterioles",
      "Decreases systemic vascular resistance and afterload",
      "Lower afterload reduces the work required for left ventricular ejection",
      "Net effect: Lowers blood pressure and helps prevent angina."
    ]
  },
  "furosemide": {
    "questionNumber": 47,
    "rawTitle": "Furosemide",
    "steps": [
      "Inhibits Na⁺-K⁺-2Cl⁻ cotransporter (NKCC2) in the thick ascending limb of loop of Henle",
      "Reduces reabsorption of sodium, potassium and chloride",
      "Reduced salt uptake weakens the medullary gradient used to concentrate urine",
      "Increases excretion of water, Na⁺, K⁺, Cl⁻, Ca²⁺ and Mg²⁺",
      "Net effect: Potent loop diuretic used for oedema and hypertension."
    ]
  },
  "omeprazole": {
    "questionNumber": 47,
    "rawTitle": "Omeprazole",
    "steps": [
      "Accumulates in acidic secretory canaliculi of gastric parietal cells",
      "Acid converts the prodrug to its reactive form",
      "Covalently inhibits the H⁺/K⁺-ATPase proton pump",
      "Blocks the final step in basal and stimulated gastric acid secretion",
      "Net effect: Reduces gastric acidity. Used in peptic ulcer disease and GERD."
    ]
  },
  "misoprostol": {
    "questionNumber": 48,
    "rawTitle": "Misoprostol",
    "steps": [
      "Converted to active misoprostol acid, a prostaglandin E₁ analogue",
      "Activates EP₃ receptors on gastric parietal cells, lowering cAMP and acid secretion",
      "Increases gastric mucus and bicarbonate, strengthening mucosal protection",
      "In uterine tissue, prostaglandin receptor activation promotes contractions and cervical ripening",
      "Net effect: Prevents NSAID-induced ulcers. Also used in obstetric/gynaecologic indications."
    ]
  },
  "metformin": {
    "questionNumber": 48,
    "rawTitle": "Metformin",
    "steps": [
      "Acts mainly by reducing hepatic glucose production, including gluconeogenesis",
      "Improves insulin sensitivity and peripheral glucose uptake",
      "Also reduces intestinal glucose absorption",
      "These actions lower fasting and post-meal glucose",
      "Net effect: Lowers blood glucose with little risk of hypoglycaemia when used alone."
    ]
  },
  "alteplase": {
    "questionNumber": 48,
    "rawTitle": "Alteplase",
    "steps": [
      "Recombinant tissue plasminogen activator (tPA)",
      "Converts plasminogen to plasmin, especially on the fibrin clot surface",
      "Plasmin cleaves the fibrin mesh that holds the thrombus together",
      "Plasmin degrades fibrin and dissolves the thrombus",
      "Net effect: Thrombolytic used in selected acute ischaemic stroke, myocardial infarction and pulmonary embolism cases."
    ]
  },
  "aspirin": {
    "questionNumber": 49,
    "rawTitle": "Aspirin",
    "steps": [
      "Irreversibly acetylates cyclooxygenase-1 (COX-1) in platelets",
      "Decreases thromboxane A2 synthesis",
      "Platelets have limited capacity to replace acetylated COX-1",
      "Inhibits platelet aggregation for the lifespan of the platelet",
      "Net effect: Antiplatelet drug used to reduce arterial thrombotic events."
    ]
  },
  "amiodarone": {
    "questionNumber": 49,
    "rawTitle": "Amiodarone",
    "steps": [
      "Class III antiarrhythmic; mainly blocks cardiac potassium channels",
      "Prolongs phase 3 repolarization, action-potential duration and effective refractory period",
      "A longer refractory period reduces the ability of re-entry circuits to sustain arrhythmia",
      "Also has sodium-channel, calcium-channel and β-adrenergic blocking actions",
      "Net effect: Suppresses various supraventricular and ventricular arrhythmias."
    ]
  },
  "losartan": {
    "questionNumber": 49,
    "rawTitle": "Losartan",
    "steps": [
      "Selectively blocks angiotensin II type 1 (AT1) receptors",
      "Prevents angiotensin-II-mediated vasoconstriction and aldosterone secretion",
      "Reduces vascular resistance and sodium/water retention",
      "Reduced arteriolar tone and sodium retention contribute to lower blood pressure",
      "Net effect: Lowers blood pressure and reduces proteinuria in appropriate patients."
    ]
  },
  "nitroglycerin": {
    "questionNumber": 50,
    "rawTitle": "Nitroglycerin",
    "steps": [
      "Converted to nitric oxide (NO) in vascular smooth muscle",
      "NO activates soluble guanylyl cyclase → increases cGMP",
      "Causes smooth-muscle relaxation, predominantly venodilation",
      "Increased venous capacity lowers venous return and ventricular filling pressure",
      "Net effect: Decreases preload and myocardial oxygen demand. Relieves angina."
    ]
  },
  "ranitidine": {
    "questionNumber": 50,
    "rawTitle": "Ranitidine",
    "steps": [
      "Competitive antagonist of histamine H2 receptors on gastric parietal cells",
      "Decreases adenylyl cyclase activity and intracellular cAMP",
      "Lower cAMP reduces stimulation of the parietal-cell proton pump",
      "Reduces basal and stimulated gastric acid secretion",
      "Net effect: Histamine H₂ blockade reduces gastric acidity."
    ]
  },
  "abciximab": {
    "questionNumber": 50,
    "rawTitle": "Abciximab",
    "steps": [
      "An antibody Fab fragment binds platelet glycoprotein IIb/IIIa (integrin αIIbβ3)",
      "Prevents adhesive proteins such as fibrinogen from binding activated platelets",
      "Fibrinogen cannot bridge adjacent platelets",
      "Platelet aggregation is reduced",
      "Net effect: Potent intravenous antiplatelet agent used in selected PCI settings."
    ]
  }
};

const EXAM_PEARLS_BY_KEY = {
  "gentamicin": [
    "Memory Tip (Q57): \"Gentamicin hurts Ears and Kidneys\" – monitor levels."
  ],
  "amphotericin b": [
    "Memory Tip (Q62): \"Ampho-terrible\": chills, kidney damage, low potassium.",
    "Exam Case Q157: Flucytosine (5-FC). — Standard induction therapy for cryptococcal meningitis is liposomal Amphotericin B plus Flucytosine for at least 2 weeks, followed by consolidation with Fluconazole. Flucytosine is converted by fungal cytosine deaminase to 5-fluorouracil, which inhibits DNA and RNA synthesis. Monitor blood counts and renal function."
  ],
  "isoniazid": [
    "Memory Tip (Q78): Rifampicin = Red-orange fluids; INH = Neuropathy + liver.",
    "Exam Case Q153: Isoniazid + Rifapentine (the 3HP regimen), given once weekly for 3 months. — This is treatment of latent TB infection (positive IGRA, no symptoms, active TB excluded). It is usually given as directly observed therapy; pyridoxine (vitamin B₆) may be added to Isoniazid in at-risk patients. Rifapentine inhibits bacterial RNA polymerase; Isoniazid inhibits mycolic acid synthesis.",
    "Exam Case Q158: Isoniazid is most likely responsible; vitamin B₆ (pyridoxine) helps prevent the complication. — Isoniazid causes peripheral neuropathy (tingling and numbness in the feet), because it interferes with pyridoxine metabolism and increases its urinary excretion. Prophylactic pyridoxine (10–50 mg daily) is given, particularly in diabetics, alcoholics, malnourished and pregnant patients, and slow acetylators."
  ],
  "rifampicin": [
    "Memory Tip (Q78): Rifampicin = Red-orange fluids; INH = Neuropathy + liver."
  ],
  "omeprazole": [
    "Memory Tip (Q89): Take 30 minutes before breakfast.",
    "Exam Case Q189: these drugs inhibit, and why does their combination increase bleeding risk? ANSWER Targets: Aspirin irreversibly inhibits platelet cyclooxygenase-1 (COX-1), blocking thromboxane A₂ synthesis; Clopidogrel (via its active metabolite) irreversibly blocks the P2Y₁₂ ADP receptor. Increased bleeding risk: They act on two different, complementary platelet activation pathways (TXA₂ and ADP), giving an additive antiplatelet effect (dual antiplatelet therapy); it reduces ischaemic events but raises bleeding risk (gastrointestinal, intracranial, procedural), especially in the elderly. A PPI (not omeprazole with clopidogrel) is advised for gastroprotection.",
    "Exam Case Q197: of the drug has disappeared from plasma. Which enzyme is inhibited, and why does the effect persist? ANSWER Enzyme inhibited: The gastric H⁺/K⁺-ATPase (proton pump) of parietal cells. Why the effect persists: Omeprazole is a prodrug activated in the acidic canaliculus and binds covalently (disulfide bond) to cysteine residues of the pump, causing irreversible inhibition. Acid secretion recovers only when new pump molecules are synthesized (turnover about 24–72 hours), so the effect outlasts the short plasma half-life (about 1 hour)."
  ],
  "heparin": [
    "Memory Tip (Q101): \"Heparin = quick, injection, aPTT. Warfarin = slow, oral, INR.\"",
    "Exam Case Q181: several days after starting Heparin. Which complication is likely, and name an appropriate non-heparin anticoagulant. ANSWER Likely complication: Heparin-induced thrombocytopenia (HIT type II), an immune-mediated reaction (IgG antibodies against the PF4–heparin complex) causing platelet activation, thrombocytopenia and paradoxical thrombosis, typically 5–10 days after starting heparin. Management: Stop all heparin (including LMWH and flushes) and start a non-heparin anticoagulant: Argatroban (direct thrombin inhibitor), Bivalirudin, or Fondaparinux/Danaparoid (or a DOAC after platelet recovery). Avoid warfarin and platelet transfusion in the acute phase."
  ],
  "clindamycin": [
    "Memory Tip (Q119): \"Clinda-mycin = C. difficile colitis.\""
  ],
  "chloramphenicol": [
    "Memory Tip (Q120): \"Chloramphenicol = Grey baby syndrome.\""
  ],
  "vancomycin": [
    "Exam Case Q151: Vancomycin (IV glycopeptide). — This is MRSA right-sided infective endocarditis (tricuspid valve) in an injection drug user. Vancomycin binds D-Ala-D-Ala of peptidoglycan precursors and blocks cell wall synthesis; it is given IV for 4–6 weeks with trough/AUC monitoring (watch nephrotoxicity, red man syndrome). Daptomycin is an alternative, particularly if vancomycin fails or the MIC is high.",
    "Exam Case Q160: Oral Fidaxomicin (preferred) or oral Vancomycin; oral Metronidazole is an alternative only if neither is available. — Initial non-fulminant Clostridioides difficile infection. Stop the offending antibiotic where possible. Fidaxomicin (macrolide, inhibits RNA polymerase) has a lower recurrence rate; oral vancomycin acts locally in the gut (not absorbed)."
  ],
  "ciprofloxacin": [
    "Exam Case Q152: DNA gyrase (topoisomerase II) and topoisomerase IV. — Ciprofloxacin blocks the breakage–resealing action of these enzymes, which prevents DNA supercoiling and replication. DNA gyrase is the main target in Gram-negative bacteria (such as E. coli in pyelonephritis) and topoisomerase IV in Gram-positive bacteria. The result is bactericidal."
  ],
  "rifapentine": [
    "Exam Case Q153: Isoniazid + Rifapentine (the 3HP regimen), given once weekly for 3 months. — This is treatment of latent TB infection (positive IGRA, no symptoms, active TB excluded). It is usually given as directly observed therapy; pyridoxine (vitamin B₆) may be added to Isoniazid in at-risk patients. Rifapentine inhibits bacterial RNA polymerase; Isoniazid inhibits mycolic acid synthesis."
  ],
  "zidovudine": [
    "Exam Case Q154: Intravenous Zidovudine (loading dose then continuous infusion during labour). — Given to women with HIV viral load > 1,000 copies/mL near delivery to reduce mother-to-child transmission, in addition to combination antiretroviral therapy and planned caesarean delivery (usually at 38 weeks) where indicated. The newborn also receives antiretroviral prophylaxis."
  ],
  "acyclovir": [
    "Exam Case Q155: Acyclovir (oral; Valacyclovir, its prodrug, can also be used). — Genital herpes simplex infection. Acyclovir is phosphorylated first by viral thymidine kinase, then by host kinases to acyclo-GTP, which inhibits viral DNA polymerase and terminates the DNA chain. Typical course for a first episode is 7–10 days; Famciclovir is also an option."
  ],
  "valacyclovir": [
    "Exam Case Q155: Acyclovir (oral; Valacyclovir, its prodrug, can also be used). — Genital herpes simplex infection. Acyclovir is phosphorylated first by viral thymidine kinase, then by host kinases to acyclo-GTP, which inhibits viral DNA polymerase and terminates the DNA chain. Typical course for a first episode is 7–10 days; Famciclovir is also an option."
  ],
  "caspofungin": [
    "Exam Case Q156: Caspofungin (an echinocandin); Micafungin or Anidulafungin are alternatives. — Candidaemia in a critically ill patient after broad-spectrum antibiotics. Echinocandins inhibit β-(1,3)-D- glucan synthase in the fungal cell wall and are first-line for invasive candidiasis. The central venous catheter should be removed if present."
  ],
  "micafungin": [
    "Exam Case Q156: Caspofungin (an echinocandin); Micafungin or Anidulafungin are alternatives. — Candidaemia in a critically ill patient after broad-spectrum antibiotics. Echinocandins inhibit β-(1,3)-D- glucan synthase in the fungal cell wall and are first-line for invasive candidiasis. The central venous catheter should be removed if present."
  ],
  "flucytosine": [
    "Exam Case Q157: Flucytosine (5-FC). — Standard induction therapy for cryptococcal meningitis is liposomal Amphotericin B plus Flucytosine for at least 2 weeks, followed by consolidation with Fluconazole. Flucytosine is converted by fungal cytosine deaminase to 5-fluorouracil, which inhibits DNA and RNA synthesis. Monitor blood counts and renal function."
  ],
  "ethambutol": [
    "Exam Case Q159: Ethambutol; toxicity: optic neuritis (retrobulbar neuritis) with loss of visual acuity and red–green colour discrimination. — The toxicity is dose- and duration-related and usually reversible if the drug is stopped early. Baseline and monthly visual acuity and colour vision testing are advised; it is used with caution in renal impairment and avoided in young children who cannot report visual symptoms."
  ],
  "fidaxomicin": [
    "Exam Case Q160: Oral Fidaxomicin (preferred) or oral Vancomycin; oral Metronidazole is an alternative only if neither is available. — Initial non-fulminant Clostridioides difficile infection. Stop the offending antibiotic where possible. Fidaxomicin (macrolide, inhibits RNA polymerase) has a lower recurrence rate; oral vancomycin acts locally in the gut (not absorbed)."
  ],
  "epinephrine": [
    "Exam Case Q161: Epinephrine (adrenaline) intramuscularly, in the anterolateral mid-thigh (0.3–0.5 mg of 1:1000 in adults). — This is anaphylaxis. Epinephrine reverses vasodilation and airway oedema (α₁), bronchospasm (β₂) and increases cardiac output (β₁). IM route is preferred for speed and safety; repeat every 5–15 minutes if needed, then give oxygen, IV fluids, and adjuncts (H₁ blockers, corticosteroids, salbutamol). Antihistamines and steroids do not replace epinephrine.",
    "Exam Case Q179: Intravenous lipid emulsion (20% Intralipid) for severe local anaesthetic systemic toxicity (LAST), along with airway management, seizure control (benzodiazepines) and advanced cardiac life support with reduced-dose epinephrine. Normal mechanism of local anaesthetics: They block voltage-gated Na⁺ channels from within the axon (inactivated state, use-dependent), preventing Na⁺ influx and propagation of the action potential, so nerve conduction stops. Systemic toxicity occurs as Na⁺ channels in the CNS and heart are blocked. Lipid emulsion is thought to act as a \"lipid sink\" that draws the drug from tissues."
  ],
  "atropine": [
    "Exam Case Q162: Atropine (antimuscarinic) and Pralidoxime (oxime cholinesterase reactivator). — This is organophosphate poisoning (DUMBELS picture). Atropine competitively blocks muscarinic effects (secretions, bradycardia, bronchospasm); give repeated doses until secretions dry. Pralidoxime reactivates phosphorylated acetylcholinesterase (especially nicotinic effects) and must be given early before \"ageing\". Also decontaminate and support the airway.",
    "Exam Case Q182: ventricular arrhythmia. Which specific antidote is indicated, and which membrane transporter does Digoxin inhibit? ANSWER Specific antidote: Digoxin-specific antibody Fab fragments (Digibind/DigiFab). Transporter inhibited: Na⁺/K⁺-ATPase (sodium pump) in myocyte membranes; inhibition raises intracellular Na⁺, which reduces Ca²⁺ extrusion through the Na⁺/Ca²⁺ exchanger, so intracellular Ca²⁺ and contractility increase. Toxicity is worsened by hypokalaemia; hyperkalaemia in acute overdose indicates severe poisoning. Also correct electrolytes, treat arrhythmias (lidocaine, phenytoin, atropine) and avoid calcium."
  ],
  "pralidoxime": [
    "Exam Case Q162: Atropine (antimuscarinic) and Pralidoxime (oxime cholinesterase reactivator). — This is organophosphate poisoning (DUMBELS picture). Atropine competitively blocks muscarinic effects (secretions, bradycardia, bronchospasm); give repeated doses until secretions dry. Pralidoxime reactivates phosphorylated acetylcholinesterase (especially nicotinic effects) and must be given early before \"ageing\". Also decontaminate and support the airway."
  ],
  "tamsulosin": [
    "Exam Case Q163: Tamsulosin (α₁A-selective blocker); Alfuzosin and Silodosin are alternatives. — Benign prostatic hyperplasia. α₁A receptors in the prostate and bladder neck are blocked, relaxing smooth muscle and improving urine flow with less effect on blood pressure than non-selective α₁ blockers. Side effects: retrograde ejaculation, dizziness and intraoperative floppy iris syndrome."
  ],
  "salbutamol": [
    "Exam Case Q164: Salbutamol (Albuterol), a short-acting β₂ agonist. — It stimulates β₂ receptors (Gs-coupled) on bronchial smooth muscle, activating adenylyl cyclase and raising cAMP, which activates protein kinase A and causes phosphorylation that reduces intracellular Ca²⁺ and myosin light-chain kinase activity, so the muscle relaxes and the airways dilate. Onset is within minutes by inhalation; side effects are tremor, tachycardia and hypokalaemia."
  ],
  "tiotropium": [
    "Exam Case Q165: Tiotropium (long-acting muscarinic antagonist, LAMA); also Umeclidinium, Glycopyrronium, Aclidinium. — It competitively blocks M₃ muscarinic receptors on airway smooth muscle, preventing acetylcholine- induced bronchoconstriction and reducing mucus secretion. It dissociates very slowly from M₃ receptors (kinetic selectivity), giving 24-hour action with once-daily dosing, and is poorly absorbed systemically. Side effects: dry mouth, urinary retention, glaucoma."
  ],
  "pyridostigmine": [
    "Exam Case Q166: Pyridostigmine. — It is a reversible acetylcholinesterase inhibitor; it increases acetylcholine at the neuromuscular junction, improving transmission in the presence of reduced functional acetylcholine receptors (autoantibodies in myasthenia gravis). Usual dose is 30–60 mg every 4–6 hours; side effects are cholinergic (diarrhoea, cramps, salivation), which can be reduced with glycopyrrolate or propantheline."
  ],
  "succinylcholine": [
    "Exam Case Q167: Succinylcholine is normally hydrolysed rapidly by plasma butyrylcholinesterase (pseudocholinesterase); when its activity is low (genetic atypical enzyme, liver disease, etc.), the drug persists and paralysis is prolonged. Normal mechanism: Succinylcholine is a depolarizing neuromuscular blocker. It acts as an agonist at the nicotinic receptor on the motor end plate, causing persistent depolarization (initial fasciculations), voltage-gated Na⁺ channels near the end plate become inactivated, and flaccid paralysis follows (phase I block). Management: continue ventilation and sedation until recovery; a plasma cholinesterase (fresh frozen plasma) may be considered.",
    "Exam Case Q178: Dantrolene (IV), for malignant hyperthermia. Mechanism: It binds the ryanodine receptor (RYR1) on the sarcoplasmic reticulum of skeletal muscle and inhibits Ca²⁺ release, stopping the sustained contraction that generates heat and metabolic acidosis. Also stop volatile anaesthetics and succinylcholine, give 100% oxygen with high flow, cool the patient, and correct hyperkalaemia and acidosis."
  ],
  "diazepam": [
    "Exam Case Q168: eight breaths per minute. What is the immediate management priority, and why should Flumazenil not be given routinely in this mixed overdose? ANSWER Immediate priority: Airway, breathing and circulation: secure the airway, give oxygen and assist ventilation (bag- mask or intubation) for respiratory depression (rate 8/min); monitor, IV access, check glucose, and give supportive care. Why not routine Flumazenil: In a mixed overdose it can precipitate seizures (it reverses the anticonvulsant effect of benzodiazepines, especially if co-ingestants lower the seizure threshold), cause acute withdrawal in dependent patients, and arrhythmias. Its half-life (about 1 hour) is shorter than that of diazepam, so re-sedation occurs. Alcohol-induced depression is not reversed by it, so ventilation remains the key treatment.",
    "Exam Case Q170: Intravenous Lorazepam (0.1 mg/kg, max 4 mg per dose); IV Diazepam or Midazolam (IM) are alternatives. — This is status epilepticus. Benzodiazepines bind the GABA-A receptor (between α and γ subunits) and increase the frequency of Cl⁻ channel opening in the presence of GABA, causing hyperpolarization and enhancing inhibitory neurotransmission. Follow with a second-line anticonvulsant (levetiracetam, phenytoin/fosphenytoin or valproate) and protect the airway."
  ],
  "flumazenil": [
    "Exam Case Q168: eight breaths per minute. What is the immediate management priority, and why should Flumazenil not be given routinely in this mixed overdose? ANSWER Immediate priority: Airway, breathing and circulation: secure the airway, give oxygen and assist ventilation (bag- mask or intubation) for respiratory depression (rate 8/min); monitor, IV access, check glucose, and give supportive care. Why not routine Flumazenil: In a mixed overdose it can precipitate seizures (it reverses the anticonvulsant effect of benzodiazepines, especially if co-ingestants lower the seizure threshold), cause acute withdrawal in dependent patients, and arrhythmias. Its half-life (about 1 hour) is shorter than that of diazepam, so re-sedation occurs. Alcohol-induced depression is not reversed by it, so ventilation remains the key treatment."
  ],
  "ethosuximide": [
    "Exam Case Q169: Ethosuximide; it primarily blocks T-type voltage-gated Ca²⁺ channels in thalamic neurons. — These are absence seizures (3 Hz spike-and-wave). Blocking T-type Ca²⁺ currents reduces thalamocortical oscillations. Valproate is preferred only if other seizure types (e.g. tonic-clonic) coexist; here no other seizure types are present."
  ],
  "lorazepam": [
    "Exam Case Q170: Intravenous Lorazepam (0.1 mg/kg, max 4 mg per dose); IV Diazepam or Midazolam (IM) are alternatives. — This is status epilepticus. Benzodiazepines bind the GABA-A receptor (between α and γ subunits) and increase the frequency of Cl⁻ channel opening in the presence of GABA, causing hyperpolarization and enhancing inhibitory neurotransmission. Follow with a second-line anticonvulsant (levetiracetam, phenytoin/fosphenytoin or valproate) and protect the airway."
  ],
  "phenytoin": [
    "Exam Case Q171: Phenytoin. — Gingival hyperplasia, hirsutism and ataxia/nystagmus are typical adverse effects of phenytoin. Its principal mechanism is use-dependent blockade of voltage-gated Na⁺ channels (prolonging the inactivated state), which suppresses high-frequency neuronal firing. Therapeutic level 10–20 µg/mL; zero-order kinetics at higher doses.",
    "Exam Case Q182: ventricular arrhythmia. Which specific antidote is indicated, and which membrane transporter does Digoxin inhibit? ANSWER Specific antidote: Digoxin-specific antibody Fab fragments (Digibind/DigiFab). Transporter inhibited: Na⁺/K⁺-ATPase (sodium pump) in myocyte membranes; inhibition raises intracellular Na⁺, which reduces Ca²⁺ extrusion through the Na⁺/Ca²⁺ exchanger, so intracellular Ca²⁺ and contractility increase. Toxicity is worsened by hypokalaemia; hyperkalaemia in acute overdose indicates severe poisoning. Also correct electrolytes, treat arrhythmias (lidocaine, phenytoin, atropine) and avoid calcium."
  ],
  "levodopa": [
    "Exam Case Q172: Carbidopa inhibits peripheral DOPA decarboxylase (it does not cross the blood–brain barrier), preventing conversion of levodopa to dopamine outside the brain. — More levodopa reaches the CNS (so the dose of levodopa can be reduced by about 75%), and peripheral dopamine-mediated effects such as nausea, vomiting, hypotension and arrhythmias are reduced. Central dopamine synthesis (in striatum) is preserved, improving Parkinson symptoms."
  ],
  "carbidopa": [
    "Exam Case Q172: Carbidopa inhibits peripheral DOPA decarboxylase (it does not cross the blood–brain barrier), preventing conversion of levodopa to dopamine outside the brain. — More levodopa reaches the CNS (so the dose of levodopa can be reduced by about 75%), and peripheral dopamine-mediated effects such as nausea, vomiting, hypotension and arrhythmias are reduced. Central dopamine synthesis (in striatum) is preserved, improving Parkinson symptoms."
  ],
  "haloperidol": [
    "Exam Case Q173: Acute dystonia (an extrapyramidal side effect with torticollis and oculogyric crisis); treat with an anticholinergic: Benztropine (IM/IV) or Diphenhydramine (IV/IM), Procyclidine, Trihexyphenidyl. — Caused by D₂ blockade in the nigrostriatal pathway disturbing the dopamine–acetylcholine balance; common in young men within hours to days of starting high-potency antipsychotics. Response is rapid after parenteral anticholinergic. Consider lowering the dose or switching to an atypical agent."
  ],
  "benztropine": [
    "Exam Case Q173: Acute dystonia (an extrapyramidal side effect with torticollis and oculogyric crisis); treat with an anticholinergic: Benztropine (IM/IV) or Diphenhydramine (IV/IM), Procyclidine, Trihexyphenidyl. — Caused by D₂ blockade in the nigrostriatal pathway disturbing the dopamine–acetylcholine balance; common in young men within hours to days of starting high-potency antipsychotics. Response is rapid after parenteral anticholinergic. Consider lowering the dose or switching to an atypical agent."
  ],
  "diphenhydramine": [
    "Exam Case Q173: Acute dystonia (an extrapyramidal side effect with torticollis and oculogyric crisis); treat with an anticholinergic: Benztropine (IM/IV) or Diphenhydramine (IV/IM), Procyclidine, Trihexyphenidyl. — Caused by D₂ blockade in the nigrostriatal pathway disturbing the dopamine–acetylcholine balance; common in young men within hours to days of starting high-potency antipsychotics. Response is rapid after parenteral anticholinergic. Consider lowering the dose or switching to an atypical agent."
  ],
  "clozapine": [
    "Exam Case Q174: Agranulocytosis (severe neutropenia); the laboratory parameter monitored is the absolute neutrophil count (ANC). — Fever and sore throat in a patient on clozapine are warning signs. Obtain an urgent complete blood count with ANC; stop clozapine if ANC falls below about 1.0 × 10⁹/L (1000/mm³) and manage infection. The risk is highest in the first 18 weeks, so weekly ANC is mandatory initially."
  ],
  "sertraline": [
    "Exam Case Q175: Serotonin syndrome; cyproheptadine (5-HT₂A antagonist) may be considered. — Sertraline (SSRI) plus tramadol (serotonergic opioid) increases synaptic serotonin, causing agitation, hyperthermia, sweating, diarrhoea and neuromuscular signs (clonus, hyperreflexia). Stop the offending drugs, give supportive care, benzodiazepines for agitation, and cooling; use cyproheptadine (or chlorpromazine/olanzapine) in moderate to severe cases."
  ],
  "tramadol": [
    "Exam Case Q175: Serotonin syndrome; cyproheptadine (5-HT₂A antagonist) may be considered. — Sertraline (SSRI) plus tramadol (serotonergic opioid) increases synaptic serotonin, causing agitation, hyperthermia, sweating, diarrhoea and neuromuscular signs (clonus, hyperreflexia). Stop the offending drugs, give supportive care, benzodiazepines for agitation, and cooling; use cyproheptadine (or chlorpromazine/olanzapine) in moderate to severe cases."
  ],
  "cyproheptadine": [
    "Exam Case Q175: Serotonin syndrome; cyproheptadine (5-HT₂A antagonist) may be considered. — Sertraline (SSRI) plus tramadol (serotonergic opioid) increases synaptic serotonin, causing agitation, hyperthermia, sweating, diarrhoea and neuromuscular signs (clonus, hyperreflexia). Stop the offending drugs, give supportive care, benzodiazepines for agitation, and cooling; use cyproheptadine (or chlorpromazine/olanzapine) in moderate to severe cases."
  ],
  "lithium": [
    "Exam Case Q176: Lithium toxicity (neurological and GI signs: vomiting, coarse tremor, ataxia). — The kidney handles lithium like sodium: it is filtered and reabsorbed in the proximal tubule. With sodium and fluid depletion (diarrhoea, dehydration), proximal reabsorption of Na⁺ and lithium rises, so lithium clearance falls and serum levels increase (narrow therapeutic index: 0.6–1.2 mmol/L). Thiazides, NSAIDs and ACE inhibitors have the same effect. Management: stop lithium, give IV saline, monitor level; haemodialysis for severe toxicity."
  ],
  "morphine": [
    "Exam Case Q177: Naloxone (competitive μ-opioid receptor antagonist), titrated IV. — The picture (pinpoint pupils, depressed respiration, reduced arousal) is opioid overdose. Naloxone's duration of action (about 30–90 minutes) is shorter than that of morphine, so sedation and respiratory depression can return (renarcotization); repeated doses or an infusion may therefore be required, along with monitoring. Give small doses in dependent patients to avoid precipitating severe withdrawal."
  ],
  "naloxone": [
    "Exam Case Q177: Naloxone (competitive μ-opioid receptor antagonist), titrated IV. — The picture (pinpoint pupils, depressed respiration, reduced arousal) is opioid overdose. Naloxone's duration of action (about 30–90 minutes) is shorter than that of morphine, so sedation and respiratory depression can return (renarcotization); repeated doses or an infusion may therefore be required, along with monitoring. Give small doses in dependent patients to avoid precipitating severe withdrawal."
  ],
  "dantrolene": [
    "Exam Case Q178: Dantrolene (IV), for malignant hyperthermia. Mechanism: It binds the ryanodine receptor (RYR1) on the sarcoplasmic reticulum of skeletal muscle and inhibits Ca²⁺ release, stopping the sustained contraction that generates heat and metabolic acidosis. Also stop volatile anaesthetics and succinylcholine, give 100% oxygen with high flow, cool the patient, and correct hyperkalaemia and acidosis."
  ],
  "warfarin": [
    "Exam Case Q180: INR. Which treatments are required for rapid reversal, and which clotting factors are affected by Warfarin? ANSWER Treatments for rapid reversal: 4-factor prothrombin complex concentrate (PCC) together with intravenous vitamin K (phytonadione 5–10 mg slow IV). Fresh frozen plasma is an alternative if PCC is not available. Stop warfarin. Clotting factors affected: Warfarin inhibits vitamin K epoxide reductase, so γ-carboxylation of factors II (prothrombin), VII, IX and X (and the anticoagulant proteins C and S) is impaired. Vitamin K alone acts slowly (hours), so PCC is needed in life-threatening bleeding.",
    "Exam Case Q181: several days after starting Heparin. Which complication is likely, and name an appropriate non-heparin anticoagulant. ANSWER Likely complication: Heparin-induced thrombocytopenia (HIT type II), an immune-mediated reaction (IgG antibodies against the PF4–heparin complex) causing platelet activation, thrombocytopenia and paradoxical thrombosis, typically 5–10 days after starting heparin. Management: Stop all heparin (including LMWH and flushes) and start a non-heparin anticoagulant: Argatroban (direct thrombin inhibitor), Bivalirudin, or Fondaparinux/Danaparoid (or a DOAC after platelet recovery). Avoid warfarin and platelet transfusion in the acute phase."
  ],
  "vitamin k": [
    "Exam Case Q180: INR. Which treatments are required for rapid reversal, and which clotting factors are affected by Warfarin? ANSWER Treatments for rapid reversal: 4-factor prothrombin complex concentrate (PCC) together with intravenous vitamin K (phytonadione 5–10 mg slow IV). Fresh frozen plasma is an alternative if PCC is not available. Stop warfarin. Clotting factors affected: Warfarin inhibits vitamin K epoxide reductase, so γ-carboxylation of factors II (prothrombin), VII, IX and X (and the anticoagulant proteins C and S) is impaired. Vitamin K alone acts slowly (hours), so PCC is needed in life-threatening bleeding."
  ],
  "argatroban": [
    "Exam Case Q181: several days after starting Heparin. Which complication is likely, and name an appropriate non-heparin anticoagulant. ANSWER Likely complication: Heparin-induced thrombocytopenia (HIT type II), an immune-mediated reaction (IgG antibodies against the PF4–heparin complex) causing platelet activation, thrombocytopenia and paradoxical thrombosis, typically 5–10 days after starting heparin. Management: Stop all heparin (including LMWH and flushes) and start a non-heparin anticoagulant: Argatroban (direct thrombin inhibitor), Bivalirudin, or Fondaparinux/Danaparoid (or a DOAC after platelet recovery). Avoid warfarin and platelet transfusion in the acute phase."
  ],
  "digoxin": [
    "Exam Case Q182: ventricular arrhythmia. Which specific antidote is indicated, and which membrane transporter does Digoxin inhibit? ANSWER Specific antidote: Digoxin-specific antibody Fab fragments (Digibind/DigiFab). Transporter inhibited: Na⁺/K⁺-ATPase (sodium pump) in myocyte membranes; inhibition raises intracellular Na⁺, which reduces Ca²⁺ extrusion through the Na⁺/Ca²⁺ exchanger, so intracellular Ca²⁺ and contractility increase. Toxicity is worsened by hypokalaemia; hyperkalaemia in acute overdose indicates severe poisoning. Also correct electrolytes, treat arrhythmias (lidocaine, phenytoin, atropine) and avoid calcium."
  ],
  "enalapril": [
    "Exam Case Q183: Which mediator contributes to the cough, and which alternative drug group could be considered? ANSWER Mediator: Bradykinin (and substance P), which accumulates because ACE (kininase II) normally degrades it; it stimulates sensory nerves in the airway to cause cough. Alternative: Angiotensin II receptor blockers (ARBs) such as Losartan, Valsartan or Candesartan, which do not inhibit bradykinin breakdown. Stop the ACE inhibitor; cough resolves in 1–4 weeks."
  ],
  "losartan": [
    "Exam Case Q183: Which mediator contributes to the cough, and which alternative drug group could be considered? ANSWER Mediator: Bradykinin (and substance P), which accumulates because ACE (kininase II) normally degrades it; it stimulates sensory nerves in the airway to cause cough. Alternative: Angiotensin II receptor blockers (ARBs) such as Losartan, Valsartan or Candesartan, which do not inhibit bradykinin breakdown. Stop the ACE inhibitor; cough resolves in 1–4 weeks."
  ],
  "spironolactone": [
    "Exam Case Q184: diuretic is added. Which drug is most likely responsible, and which receptor mediates its diuretic action? ANSWER Drug most likely responsible: Spironolactone. Receptor: Its diuretic action is mediated by blocking the intracellular mineralocorticoid (aldosterone) receptor in the late distal tubule and collecting duct. Gynaecomastia and breast tenderness result from its anti-androgenic and progestogenic effects (blocks androgen receptors and increases oestrogen levels). Switching to Eplerenone (more selective) avoids this."
  ],
  "adenosine": [
    "Exam Case Q185: Intravenous Adenosine (rapid bolus, 6 mg followed by 12 mg if needed, with a saline flush). — This is paroxysmal supraventricular tachycardia (AV nodal re-entry). Adenosine activates A₁ receptors, opens K⁺ channels and causes transient AV nodal block, terminating re-entry; its half-life is under 10 seconds. Alternatives are IV Verapamil or Diltiazem. Warn the patient about transient flushing, chest tightness and dyspnoea."
  ],
  "sildenafil": [
    "Exam Case Q186: and what shared signaling pathway explains the risk of profound hypotension? ANSWER Drug group to avoid: Organic nitrates (nitroglycerin, isosorbide dinitrate/mononitrate, amyl nitrite) and nitrate-like nicorandil. Shared pathway: The nitric oxide–cGMP pathway. Nitrates release NO, which stimulates guanylyl cyclase and increases cGMP; sildenafil inhibits PDE-5, which degrades cGMP, so cGMP accumulates. The combined effect causes excessive smooth muscle relaxation and profound, life-threatening hypotension. Avoid nitrates within 24 hours of sildenafil (48 hours for tadalafil); treat chest pain with non-nitrate options and seek urgent care."
  ],
  "nitroglycerin": [
    "Exam Case Q186: and what shared signaling pathway explains the risk of profound hypotension? ANSWER Drug group to avoid: Organic nitrates (nitroglycerin, isosorbide dinitrate/mononitrate, amyl nitrite) and nitrate-like nicorandil. Shared pathway: The nitric oxide–cGMP pathway. Nitrates release NO, which stimulates guanylyl cyclase and increases cGMP; sildenafil inhibits PDE-5, which degrades cGMP, so cGMP accumulates. The combined effect causes excessive smooth muscle relaxation and profound, life-threatening hypotension. Avoid nitrates within 24 hours of sildenafil (48 hours for tadalafil); treat chest pain with non-nitrate options and seek urgent care."
  ],
  "furosemide": [
    "Exam Case Q187: Furosemide (IV); site of action: thick ascending limb of the loop of Henle; transporter: Na⁺-K⁺-2Cl⁻ cotransporter (NKCC2) in the luminal membrane. — Blocking NKCC2 prevents reabsorption of about 25% of filtered sodium, causing brisk diuresis. IV furosemide also causes early venodilation, reducing preload and relieving pulmonary congestion. Bumetanide and Torsemide are alternatives. Monitor K⁺, Mg²⁺, Na⁺, renal function and hearing at high doses."
  ],
  "atorvastatin": [
    "Exam Case Q188: Clarithromycin. Which serious adverse effect should be suspected, and how can this interaction increase the risk? ANSWER Serious adverse effect: Rhabdomyolysis (statin-induced myopathy: severe muscle pain, weakness and dark urine from myoglobinuria), which may lead to acute kidney injury. Interaction: Clarithromycin is a strong CYP3A4 inhibitor (and inhibits OATP/P-glycoprotein), so atorvastatin metabolism is reduced and its plasma level rises, markedly increasing the risk of myotoxicity. Stop the statin, check CK, hydrate and monitor renal function. Azithromycin is a safer macrolide choice."
  ],
  "clarithromycin": [
    "Exam Case Q188: Clarithromycin. Which serious adverse effect should be suspected, and how can this interaction increase the risk? ANSWER Serious adverse effect: Rhabdomyolysis (statin-induced myopathy: severe muscle pain, weakness and dark urine from myoglobinuria), which may lead to acute kidney injury. Interaction: Clarithromycin is a strong CYP3A4 inhibitor (and inhibits OATP/P-glycoprotein), so atorvastatin metabolism is reduced and its plasma level rises, markedly increasing the risk of myotoxicity. Stop the statin, check CK, hydrate and monitor renal function. Azithromycin is a safer macrolide choice."
  ],
  "aspirin": [
    "Exam Case Q189: these drugs inhibit, and why does their combination increase bleeding risk? ANSWER Targets: Aspirin irreversibly inhibits platelet cyclooxygenase-1 (COX-1), blocking thromboxane A₂ synthesis; Clopidogrel (via its active metabolite) irreversibly blocks the P2Y₁₂ ADP receptor. Increased bleeding risk: They act on two different, complementary platelet activation pathways (TXA₂ and ADP), giving an additive antiplatelet effect (dual antiplatelet therapy); it reduces ischaemic events but raises bleeding risk (gastrointestinal, intracranial, procedural), especially in the elderly. A PPI (not omeprazole with clopidogrel) is advised for gastroprotection.",
    "Exam Case Q200: syndrome is associated with Aspirin use in children with viral illness and name an alternative antipyretic. ANSWER Serious syndrome: Reye syndrome (acute encephalopathy with fatty degeneration of the liver, hypoglycaemia and raised ammonia) in children with influenza or varicella given Aspirin. Aspirin should therefore be avoided in children and adolescents under 16 years with viral illness. Alternative antipyretic: Paracetamol (Acetaminophen) in an appropriate weight-based dose; Ibuprofen is another option."
  ],
  "clopidogrel": [
    "Exam Case Q189: these drugs inhibit, and why does their combination increase bleeding risk? ANSWER Targets: Aspirin irreversibly inhibits platelet cyclooxygenase-1 (COX-1), blocking thromboxane A₂ synthesis; Clopidogrel (via its active metabolite) irreversibly blocks the P2Y₁₂ ADP receptor. Increased bleeding risk: They act on two different, complementary platelet activation pathways (TXA₂ and ADP), giving an additive antiplatelet effect (dual antiplatelet therapy); it reduces ischaemic events but raises bleeding risk (gastrointestinal, intracranial, procedural), especially in the elderly. A PPI (not omeprazole with clopidogrel) is advised for gastroprotection."
  ],
  "metformin": [
    "Exam Case Q190: rare but serious adverse effect becomes a concern, and what is Metformin’s principal glucose-lowering action? ANSWER Adverse effect: Metformin-associated lactic acidosis, because metformin accumulates when renal function is severely reduced (it is eliminated unchanged by the kidney) and impairs mitochondrial respiration and lactate clearance. It is contraindicated at eGFR < 30 mL/min. Principal glucose-lowering action: Decreases hepatic gluconeogenesis (AMPK activation and inhibition of mitochondrial complex I), and increases peripheral insulin sensitivity and glucose uptake. It does not stimulate insulin secretion."
  ],
  "glibenclamide": [
    "Exam Case Q191: glucose is markedly reduced. Which pancreatic ion channel is affected by this drug, and how does this increase insulin secretion? ANSWER Channel affected: The ATP-sensitive K⁺ channel (K_ATP; Kir6.2 pore with SUR1 subunit) on pancreatic β-cells. How it increases insulin secretion: Glibenclamide binds the SUR1 subunit and closes the K_ATP channel, so K⁺ efflux falls and the membrane depolarizes; this opens voltage-gated Ca²⁺ channels, Ca²⁺ influx rises, and insulin granules are released, independent of the glucose level. Hence prolonged hypoglycaemia, especially in the elderly, renal impairment and when meals are missed."
  ],
  "empagliflozin": [
    "Exam Case Q192: infection. Which renal transporter does this drug inhibit, and which serious ketoacidosis-related adverse effect should also be recognized? ANSWER Transporter inhibited: Sodium–glucose cotransporter 2 (SGLT2) in the early proximal convoluted tubule; it blocks glucose reabsorption, causing glycosuria and lowering blood glucose, blood pressure and weight, with cardiac and renal protection. Serious adverse effect to recognize: Euglycaemic diabetic ketoacidosis (nausea, vomiting, abdominal pain, malaise with near-normal glucose). Other adverse effects: genital mycotic infections, urinary tract infection, volume depletion, Fournier gangrene. Stop the drug during acute illness, fasting or before surgery."
  ],
  "glucagon": [
    "Exam Case Q193: Glucagon (1 mg IM or SC, or intranasal). — Glucagon binds hepatic glucagon receptors (Gs-coupled), increases cAMP, and activates glycogen phosphorylase, so glycogenolysis and gluconeogenesis raise blood glucose within 10–15 minutes. It is less effective if liver glycogen is depleted (alcohol, starvation). Nausea or vomiting may follow; give oral carbohydrate once the patient wakes, and IV dextrose when access is available."
  ],
  "propylthiouracil": [
    "Exam Case Q194: requires urgent investigation, and which steps in thyroid hormone production does this drug inhibit? ANSWER Serious adverse effect: Agranulocytosis (severe neutropenia; fever and sore throat are warning signs). Stop the drug and check a complete blood count urgently. (Propylthiouracil also causes hepatotoxicity.) Steps inhibited: Propylthiouracil inhibits thyroid peroxidase, thereby blocking oxidation of iodide, iodination of tyrosine residues on thyroglobulin (organification) and coupling of iodotyrosines (MIT and DIT) to form T₃ and T₄; it also inhibits peripheral conversion of T₄ to T₃ (5′-deiodinase)."
  ],
  "levothyroxine": [
    "Exam Case Q195: adherence, thyroid function remains poorly controlled. Which interaction explains this finding, and how should administration be separated? ANSWER Interaction: Oral iron (and calcium, antacids, sucralfate, bile-acid binders) binds levothyroxine in the gut, forming insoluble complexes that reduce its absorption, so thyroid function stays poorly controlled. Administration: Take levothyroxine alone on an empty stomach (30–60 minutes before breakfast) and take iron or calcium at least 4 hours apart (for example, in the evening). Recheck TSH about 6–8 weeks after the change."
  ],
  "prednisolone": [
    "Exam Case Q196: vomiting and hypotension. Which complication has occurred, and why does prolonged glucocorticoid treatment suppress endogenous cortisol production? ANSWER Complication: Acute adrenal insufficiency (adrenal crisis): weakness, vomiting, hypotension, hypoglycaemia, hyponatraemia and hyperkalaemia. Why: Long-term exogenous glucocorticoid exerts negative feedback on the hypothalamus (CRH) and pituitary (ACTH), so the adrenal cortex atrophies and cannot produce cortisol quickly after abrupt withdrawal. Treat with IV hydrocortisone, saline and dextrose; prevent by tapering gradually and giving stress doses during illness."
  ],
  "misoprostol": [
    "Exam Case Q198: Misoprostol (PGE₁ analogue). Why pregnancy is a contraindication: It stimulates uterine contractions and cervical ripening, which can cause miscarriage/abortion, premature labour, uterine rupture and congenital malformations (e.g. Möbius syndrome, limb defects). Women of childbearing age need effective contraception and a negative pregnancy test before use. Diarrhoea is its most common side effect."
  ],
  "n-acetylcysteine": [
    "Exam Case Q199: timed plasma concentration is above the treatment line. Which antidote is indicated, and how does it protect the liver? ANSWER Antidote: N-acetylcysteine (NAC), given IV or orally, especially when the 4-hour plasma level plots above the treatment line on the Rumack-Matthew nomogram; best started within 8–10 hours. Hepatoprotection: In overdose, glutathione stores are depleted and the toxic metabolite NAPQI (formed by CYP2E1/3A4) binds hepatocyte proteins and causes necrosis. NAC replenishes glutathione (it provides cysteine), acts as a glutathione substitute that directly conjugates NAPQI, and supports sulfation; it also has antioxidant and anti-inflammatory effects."
  ],
  "paracetamol": [
    "Exam Case Q200: syndrome is associated with Aspirin use in children with viral illness and name an alternative antipyretic. ANSWER Serious syndrome: Reye syndrome (acute encephalopathy with fatty degeneration of the liver, hypoglycaemia and raised ammonia) in children with influenza or varicella given Aspirin. Aspirin should therefore be avoided in children and adolescents under 16 years with viral illness. Alternative antipyretic: Paracetamol (Acetaminophen) in an appropriate weight-based dose; Ibuprofen is another option."
  ]
};

const CLASS_REMEMBERS = {
  "antibacterials-broad-spectrum": [
    "Cell wall = β-lactams + vancomycin. Ribosome: 'Buy AT 30, CCEL (sell) at 50' (Aminoglycosides, Tetracyclines = 30S; Chloramphenicol, Clindamycin, Erythromycin, Linezolid = 50S)."
  ],
  "beta-lactam-antibiotics": [
    "Cell wall inhibitors = Penicillins, Cephalosporins, Carbapenems, Aztreonam (monobactam), Vancomycin; all are bactericidal."
  ],
  "antitubercular-drugs": [
    "HRZE = 'Hard Rock Zone Express' (Isoniazid, Rifampicin, Pyrazinamide, Ethambutol). Rifampicin causes red-orange fluids; INH causes peripheral neuropathy (give B6)."
  ],
  "antifungal-antiviral-antiparasitic": [
    "-vir = antiviral; -navir = HIV protease inhibitor; -tegravir = integrase inhibitor; -ciclovir = anti-herpes. Amphotericin B ('Ampho-terrible'): chills, nephrotoxicity, hypokalemia."
  ],
  "ace-inhibitors-arbs": [
    "Antihypertensive ABCD: ACEi/ARB, Beta-blocker, Calcium blocker, Diuretic."
  ],
  "antianginal-chf-drugs": [
    "Nitrates ↓ preload; β-blockers & CCBs ↓ heart rate/workload; add Aspirin + Statin to prevent events."
  ],
  "antiarrhythmic-drugs": [
    "Vaughan Williams Classes I-IV: 'Some Block Potassium Channels' = Sodium, Beta, Potassium, Calcium."
  ],
  "antidiabetics": [
    "-gliptin = DPP-4 inhibitor; -gliflozin = SGLT2 inhibitor; -glutide = GLP-1 agonist; -glitazone = PPAR-γ TZD."
  ],
  "hematinics-anticoagulants-antiplatelets": [
    "Heparin = quick, parenteral, monitor aPTT (antidote: protamine). Warfarin = slow, oral, monitor INR (antidote: vitamin K / 4F-PCC)."
  ],
  "cholinergic-agonists": [
    "Muscarinic effects = SLUDGE / DUMBBELSS (Salivation, Lacrimation, Urination, Defecation, GI cramps, Emesis)."
  ],
  "anticholinergic-drugs": [
    "Atropine toxidrome: 'Dry as a bone, red as a beet, blind as a bat, mad as a hatter, hot as a hare'."
  ],
  "alpha-blockers": [
    "-osin = α1-blocker; -olol = β-blocker."
  ],
  "beta-blockers": [
    "-olol = β-blocker; Labetalol & Carvedilol block both α1 and β receptors."
  ],
  "sedative-hypnotics-anxiolytics": [
    "Benzodiazepines end in -zepam/-zolam (↑ frequency of GABA-A Cl⁻ opening); Barbiturates end in -barbital (↑ duration of Cl⁻ opening). Antidote for BZDs = Flumazenil."
  ],
  "local-anesthetics": [
    "Amides have two 'i's in the name (Lidocaine, Bupivacaine, Ropivacaine); Esters have one 'i' (Procaine, Tetracaine, Benzocaine)."
  ],
  "antiepileptic-drugs": [
    "Tonic-clonic/focal: Phenytoin, Carbamazepine, Valproate. Absence: Ethosuximide, Valproate. Status epilepticus: Lorazepam/Diazepam IV then Phenytoin/Levetiracetam."
  ]
};

function normName(v) {
  return String(v || '').toLowerCase().replace(/\s*\(.*?\)/g, '').trim();
}

function applyExamEnrichments(drugs, classifications) {
  const classToDrugIds = new Map();

  const enrichedDrugs = drugs.map((drug) => {
    if (!drug) return drug;
    if (drug.classificationId) {
      if (!classToDrugIds.has(drug.classificationId)) {
        classToDrugIds.set(drug.classificationId, new Set());
      }
      classToDrugIds.get(drug.classificationId).add(drug.id);
    }

    const candidates = [
      normName(drug.genericName),
      String(drug.id || '').toLowerCase().replace(/-/g, ' '),
      ...(drug.synonyms || []).map(normName),
    ].filter(Boolean);

    // Match alias edge cases
    if (candidates.includes('acetaminophen') || candidates.includes('paracetamol')) {
      candidates.push('paracetamol', 'acetaminophen');
    }
    if (candidates.includes('valproate') || candidates.includes('valproic acid')) {
      candidates.push('sodium valproate', 'valproate');
    }
    if (candidates.includes('unfractionated heparin') || candidates.includes('heparin')) {
      candidates.push('heparin', 'unfractionated heparin');
    }
    if (candidates.includes('co-trimoxazole') || candidates.includes('trimethoprim-sulfamethoxazole')) {
      candidates.push('co-trimoxazole');
    }

    let flow = null;
    for (const key of candidates) {
      if (MOA_FLOWS_BY_KEY[key]) {
        flow = MOA_FLOWS_BY_KEY[key];
        break;
      }
    }

    const extraPearls = [];
    for (const key of candidates) {
      if (EXAM_PEARLS_BY_KEY[key]) {
        for (const p of EXAM_PEARLS_BY_KEY[key]) {
          if (!extraPearls.includes(p)) extraPearls.push(p);
        }
      }
    }

    if (!flow && extraPearls.length === 0) return drug;

    const existingSteps = Array.isArray(drug.moaSteps) ? drug.moaSteps : [];
    const nextSteps = flow ? flow.steps : existingSteps;

    const existingExamPoints = Array.isArray(drug.mbbsCorner?.examPoints) ? [...drug.mbbsCorner.examPoints] : [];
    for (const ep of extraPearls) {
      if (!existingExamPoints.includes(ep)) existingExamPoints.push(ep);
    }

    const existingClinicalPearls = Array.isArray(drug.clinicalPearls) ? [...drug.clinicalPearls] : [];
    for (const cp of extraPearls) {
      if (!existingClinicalPearls.includes(cp)) existingClinicalPearls.push(cp);
    }

    return {
      ...drug,
      moaSteps: nextSteps,
      clinicalPearls: existingClinicalPearls,
      mbbsCorner: {
        ...(drug.mbbsCorner || {}),
        examPoints: existingExamPoints,
      },
    };
  });

  const existingClassIds = new Set(classifications.filter(Boolean).map((c) => c.id));
  const mergedClassInput = [
    ...classifications.filter(Boolean),
    ...EXACT_STANDALONE_CLASSIFICATIONS.filter((c) => !existingClassIds.has(c.id)),
  ];

  const enrichedClasses = mergedClassInput.map((c) => {
    if (!c) return c;
    const mergedIds = new Set(c.drugIds || []);
    const linked = classToDrugIds.get(c.id);
    if (linked) {
      for (const id of linked) mergedIds.add(id);
    }
    const mbbsPoints = [...(c.mbbsPoints || [])];
    for (const tip of (CLASS_REMEMBERS[c.id] || [])) {
      if (!mbbsPoints.includes(tip)) mbbsPoints.push(tip);
    }
    const exactTree = EXACT_CLASSIFICATION_TREES[c.id];
    let updated = {
      ...c,
      drugIds: Array.from(mergedIds),
      mbbsPoints,
    };
    if (c.id === 'antitubercular-drugs') {
      updated = {
        ...updated,
        name: 'Antitubercular Drugs (First- & Second-Line Regimens)',
        subclasses: [
          { name: 'First line drugs', drugs: ['Isoniazid', 'Rifampin', 'Pyrazinamide', 'Ethambutol', 'Streptomycin'] },
          { name: 'Second line — Fluoroquinolones', drugs: ['Ofloxacin', 'Levofloxacin', 'Moxifloxacin', 'Ciprofloxacin'] },
          { name: 'Second line — Other oral drugs', drugs: ['Ethionamide', 'Prothionamide', 'Cycloserine', 'Terizidone', 'Paraamino-salicylic acid (PAS)', 'Rifabutin', 'Rifapentine'] },
          { name: 'Second line — Injectable drugs', drugs: ['Kanamycin', 'Amikacin', 'Capreomycin'] },
        ],
        drugIds: Array.from(new Set([
          ...mergedIds,
          'isoniazid', 'rifampicin', 'pyrazinamide', 'ethambutol', 'streptomycin',
          'ofloxacin', 'levofloxacin', 'moxifloxacin', 'ciprofloxacin',
          'ethionamide', 'prothionamide', 'cycloserine', 'terizidone', 'para-aminosalicylic-acid',
          'rifabutin', 'rifapentine', 'kanamycin', 'amikacin', 'capreomycin',
        ])),
      };
    }
    if (exactTree) {
      updated.tree = exactTree;
    }
    return updated;
  });

  return { drugs: enrichedDrugs, classifications: enrichedClasses };
}

module.exports = { applyExamEnrichments };
