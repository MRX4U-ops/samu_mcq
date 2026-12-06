// Standalone classification cards matching exact textbook diagrams and
// multi-level `tree` flowchart structures for every diagram in the collection.

const EXACT_STANDALONE_CLASSIFICATIONS = [
  {
    id: 'antibacterial-moa-classification',
    name: 'Mechanism of Action of Antibacterial Drugs',
    category: 'Antimicrobial Pharmacology',
    system: 'Infectious Diseases',
    definition: 'Classification of antibacterial drugs by primary mechanism of action: Cell wall synthesis inhibition, Cell membrane leakage, Protein synthesis (30S/50S) inhibition, mRNA misreading, DNA gyrase inhibition, DNA function interference, and Intermediary metabolism blockade.',
    subclasses: [
      { name: 'Inhibit cell wall synthesis', drugs: ['Penicillins', 'Cephalosporins', 'Carbapenems', 'Monobactams', 'Vancomycin', 'Cycloserine', 'Bacitracin'] },
      { name: 'Cause leakage from cell membranes', drugs: ['Polymyxin', 'Colistin', 'Bacitracin', 'Amphotericin B'] },
      { name: 'Inhibit protein synthesis', drugs: ['Tetracyclines', 'Chloramphenicol', 'Erythromycin', 'Clindamycin', 'Linezolid'] },
      { name: 'Cause misreading of m-RNA → affect permeability', drugs: ['Streptomycin', 'Gentamicin'] },
      { name: 'Inhibit DNA gyrase', drugs: ['Ciprofloxacin'] },
      { name: 'Interfere with DNA function', drugs: ['Rifampin'] },
      { name: 'Interfere with intermediary metabolism', drugs: ['Sulfonamides', 'Sulfones', 'Trimethoprim', 'Pyrimethamine', 'Para amino-salicylic acid', 'Metronidazole'] },
    ],
    mechanism: 'Cell-wall inhibitors (beta-lactams, Vancomycin) block peptidoglycan cross-linking; 30S/50S blockers halt ribosomal protein synthesis (aminoglycosides cause mRNA misreading & are bactericidal); fluoroquinolones inhibit DNA gyrase; Rifampin inhibits RNA polymerase; Sulfonamides/TMP/Pyrimethamine block folate metabolism.',
    therapeuticUses: [
      'Gram-positive / Gram-negative empiric and targeted bacterial therapy',
      'Synergistic bactericidal folate blockade (Trimethoprim + Sulfamethoxazole; Pyrimethamine + Sulfadiazine)',
      'Anaerobic & protozoal DNA strand breaks (Metronidazole)',
    ],
    contraindications: [
      'G6PD deficiency (Sulfonamides, Sulfones/Dapsone)',
      'Myasthenia gravis & pregnancy (Aminoglycosides, Fluoroquinolones)',
    ],
    adverseEffects: [
      'Hypersensitivity & anaphylaxis (Penicillins/Cephalosporins)',
      'Nephrotoxicity & ototoxicity (Aminoglycosides, Vancomycin, Polymyxins)',
      'Tendonitis & QT prolongation (Fluoroquinolones)',
      'Gray baby syndrome & aplastic anemia (Chloramphenicol)',
    ],
    keyDifferences: 'Aminoglycosides are uniquely bactericidal among protein-synthesis inhibitors because they bind 30S irreversibly, cause mRNA misreading, and disrupt cell membrane permeability; Bacteriostatic agents (Tetracyclines, Macrolides, Clindamycin, Chloramphenicol, Linezolid) reversibly arrest growth.',
    mbbsPoints: [
      '50S subunit inhibitors: Macrolides, Clindamycin, Chloramphenicol, Linezolid ("Buy AT 30, CCELL at 50")',
      'Trimethoprim & Pyrimethamine inhibit DHFR; Sulfonamides, Sulfones & PAS target DHPS / folate metabolism',
    ],
    drugIds: [
      'penicillin-g', 'ceftriaxone', 'meropenem', 'aztreonam', 'vancomycin', 'cycloserine', 'bacitracin',
      'polymyxin-b', 'colistin', 'amphotericin-b', 'tetracycline', 'chloramphenicol', 'erythromycin',
      'clindamycin', 'linezolid', 'streptomycin', 'gentamicin', 'ciprofloxacin', 'rifampicin',
      'sulfamethoxazole', 'co-trimoxazole', 'dapsone', 'trimethoprim', 'pyrimethamine', 'para-aminosalicylic-acid', 'metronidazole',
    ],
  },
  {
    id: 'anticoagulants',
    name: 'Anticoagulants',
    category: 'Haematology & Oncology',
    system: 'Hematology / Vascular',
    definition: 'Parenteral and oral anticoagulants inhibiting coagulation cascade factors indirectly via Antithrombin III (UFH, LMWH, Fondaparinux, Danaparoid), directly on Thrombin/IIa (Bivalirudin, Argatroban, Dabigatran), directly on Factor Xa (Rivaroxaban, Apixaban), or via Vitamin K epoxide reductase (Warfarin, Dicumarol, Acenocoumarol).',
    subclasses: [
      { name: 'Parenteral — Indirect thrombin inhibitors', drugs: ['Heparin (unfractionated)', 'Enoxaparin', 'Reviparin', 'Nadroparin', 'Dalteparin', 'Parnaparin', 'Ardeparin', 'Fondaparinux', 'Danaparoid'] },
      { name: 'Parenteral — Direct thrombin inhibitors', drugs: ['Bivalirudin', 'Argatroban'] },
      { name: 'Oral — Vit K antagonists', drugs: ['Bishydroxycoumarin (dicumarol)', 'Warfarin sod.', 'Acenocoumarol (Nicoumalone)', 'Ethyl biscoumacetate'] },
      { name: 'Oral — Direct factor Xa inhibitor', drugs: ['Rivaroxaban', 'Apixaban'] },
      { name: 'Oral — Direct thrombin inhibitor', drugs: ['Dabigatran etexilate'] },
    ],
    mechanism: 'Indirect parenteral anticoagulants potentiate Antithrombin III to inactivate Factors IIa and/or Xa. Direct thrombin inhibitors bind active-site thrombin directly. Vitamin K antagonists inhibit VKORC1 reducing synthesis of Factors II, VII, IX, X and Proteins C/S.',
    therapeuticUses: [
      'DVT & Pulmonary Embolism prophylaxis and treatment (UFH, LMWHs, Apixaban, Rivaroxaban)',
      'Non-valvular atrial fibrillation stroke prevention (DOACs; Warfarin for mechanical valves)',
      'Heparin-induced thrombocytopenia / HIT (Argatroban, Bivalirudin, Fondaparinux)',
    ],
    contraindications: [
      'Active major hemorrhage or severe uncontrolled hypertension',
      'HIT (stop UFH/LMWH immediately — switch to Argatroban/Bivalirudin)',
      'Pregnancy (Warfarin & oral VKAs contraindicated — use LMWH/UFH)',
    ],
    adverseEffects: [
      'Bleeding (all anticoagulants)',
      'HIT (type II immune thrombocytopenia) & osteoporosis (UFH > LMWH)',
      'Warfarin skin necrosis (initial Protein C drop) & fetal warfarin syndrome',
    ],
    keyDifferences: 'UFH is monitored via aPTT (antidote: Protamine sulfate); Warfarin via PT/INR (antidote: Vitamin K1 + 4F-PCC); Dabigatran antidote = Idarucizumab; Apixaban/Rivaroxaban antidote = Andexanet alfa.',
    mbbsPoints: [
      'LMWHs (Enoxaparin, Dalteparin, etc.) selectively inhibit Factor Xa via AT-III with predictable kinetics and lower HIT risk',
      'Warfarin blocks γ-carboxylation of clotting factors X, IX, VII, II ("1972") + Proteins C & S',
    ],
    drugIds: [
      'heparin', 'enoxaparin', 'reviparin', 'nadroparin', 'dalteparin', 'parnaparin', 'ardeparin',
      'fondaparinux', 'danaparoid', 'bivalirudin', 'argatroban', 'dicumarol', 'warfarin',
      'acenocoumarol', 'ethyl-biscoumacetate', 'rivaroxaban', 'apixaban', 'dabigatran',
    ],
  },
  {
    id: 'antiplatelet-drugs',
    name: 'Antiplatelet Drugs (Antithrombotic drugs)',
    category: 'Haematology & Oncology',
    system: 'Hematology / Cardiovascular',
    definition: 'Arterial antithrombotic agents inhibiting platelet activation, granule release, ADP P2Y12 signaling, or final-common-pathway GP IIb/IIIa fibrinogen cross-linking.',
    subclasses: [
      { name: 'Thromboxane synthesis inhibitor', drugs: ['Aspirin'] },
      { name: 'Platelet cAMP enhancer', drugs: ['Dipyridamole'] },
      { name: 'P2Y12 receptor blockers', drugs: ['Ticlopidine', 'Clopidogrel', 'Prasugrel', 'Ticagrelor'] },
      { name: 'GP IIb/IIIa antagonists', drugs: ['Abciximab', 'Eptifibatide', 'Tirofiban'] },
    ],
    mechanism: 'Low-dose Aspirin irreversibly acetylates platelet COX-1 reducing TXA2 synthesis. Dipyridamole inhibits PDE and adenosine uptake (↑ platelet cAMP). Clopidogrel/Prasugrel/Ticlopidine (irreversible prodrugs) and Ticagrelor (reversible direct) block ADP P2Y12 receptors. Abciximab/Eptifibatide/Tirofiban block GP IIb/IIIa.',
    therapeuticUses: [
      'Acute coronary syndrome & post-PCI stent prophylaxis (Dual Antiplatelet Therapy: Aspirin + Ticagrelor/Prasugrel/Clopidogrel)',
      'Secondary prevention of ischemic stroke/TIA (Aspirin + Dipyridamole or Clopidogrel)',
      'High-risk PCI / bailout thrombosis (IV GP IIb/IIIa inhibitors)',
    ],
    contraindications: [
      'Prior stroke or TIA (Prasugrel — increased fatal intracranial hemorrhage)',
      'Active GI ulceration / intracranial bleeding',
    ],
    adverseEffects: [
      'GI bleeding & bronchospasm (Aspirin)',
      'Neutropenia & TTP (Ticlopidine)',
      'Dyspnea & ventricular pauses (Ticagrelor)',
      'Severe thrombocytopenia (Abciximab)',
    ],
    keyDifferences: 'Ticagrelor is directly active and REVERSIBLE at P2Y12 (high-dose Aspirin >100 mg reduces its efficacy); Clopidogrel & Prasugrel are irreversible prodrugs requiring hepatic CYP activation.',
    mbbsPoints: [
      'Clopidogrel requires CYP2C19 bioactivation (avoid Omeprazole/Esomeprazole — use Pantoprazole)',
      'Abciximab is a Fab monoclonal fragment; Eptifibatide (peptide) & Tirofiban (non-peptide) are reversible small molecules',
    ],
    drugIds: ['aspirin', 'dipyridamole', 'ticlopidine', 'clopidogrel', 'prasugrel', 'ticagrelor', 'abciximab', 'eptifibatide', 'tirofiban'],
  },
  {
    id: 'thrombolytic-drugs',
    name: 'Thrombolytic Drugs',
    category: 'Haematology & Oncology',
    system: 'Hematology / Emergency',
    definition: 'Fibrinolytic plasminogen activators used for emergency clot lysis in acute ischemic stroke, STEMI (when primary PCI unavailable), and massive pulmonary embolism.',
    subclasses: [
      { name: 'Streptokinase', drugs: ['Streptokinase'] },
      { name: 'Urokinase', drugs: ['Urokinase'] },
      { name: 'Anistreplase', drugs: ['Anistreplase'] },
      { name: 'Tissue Plasminogen Activators (t-PA)', drugs: ['Alteplase', 'Reteplase', 'Tenecteplase'] },
    ],
    mechanism: 'Convert endogenous plasminogen into active plasmin, which cleaves fibrin meshwork to dissolve established arterial or venous thrombi. Recombinant t-PAs (Alteplase, Reteplase, Tenecteplase) are fibrin-selective ("clot-selective").',
    therapeuticUses: [
      'Acute ischemic stroke within 4.5 hours of symptom onset (IV Alteplase / Tenecteplase)',
      'Acute STEMI when primary PCI cannot be performed within 120 minutes',
      'Massive hemodynamically unstable pulmonary embolism',
    ],
    contraindications: [
      'Any prior intracranial hemorrhage or ischemic stroke within 3 months',
      'Active internal bleeding, recent major surgery/head trauma, aortic dissection',
      'Prior Streptokinase exposure within 6–12 months or recent streptococcal infection (anti-streptokinase antibodies)',
    ],
    adverseEffects: [
      'Intracranial & systemic hemorrhage (reverse with Tranexamic acid / Aminocaproic acid + Cryoprecipitate)',
      'Hypotension & allergic anaphylactic reactions (Streptokinase / Anistreplase)',
    ],
    keyDifferences: 'Tenecteplase has the longest half-life and highest fibrin specificity allowing single IV bolus dosing; Streptokinase is non-fibrin-selective and antigenic.',
    mbbsPoints: [
      'Antifibrinolytic antidotes for overdose/bleeding: Tranexamic acid or ε-Aminocaproic acid (EACA)',
      'Alteplase/Tenecteplase are fibrin-selective t-PAs causing less systemic fibrinogen depletion than Streptokinase',
    ],
    drugIds: ['streptokinase', 'urokinase', 'anistreplase', 'alteplase', 'reteplase', 'tenecteplase'],
  },
  {
    id: 'antileprotic-drugs',
    name: 'Antileprotic Drugs',
    category: 'Antimicrobial Pharmacology',
    system: 'Infectious Diseases / Dermatology',
    definition: 'WHO multidrug therapy (MDT) and alternative bactericidal agents against Mycobacterium leprae across Sulfone, Phenazine derivative, Antitubercular drugs, and Other antibiotics.',
    subclasses: [
      { name: 'Sulfone', drugs: ['Dapsone'] },
      { name: 'Phenazine derivative', drugs: ['Clofazimine'] },
      { name: 'Antitubercular drugs', drugs: ['Rifampin', 'Ethionamide'] },
      { name: 'Other antibiotics', drugs: ['Ofloxacin', 'Moxifloxacin', 'Minocycline', 'Clarithromycin'] },
    ],
    mechanism: 'Dapsone inhibits mycobacterial dihydropteroate synthase (folate synthesis); Clofazimine binds mycobacterial DNA and generates reactive oxygen species + anti-inflammatory action against ENL; Rifampin inhibits bacterial RNA polymerase; Ethionamide inhibits mycolic acid synthesis.',
    therapeuticUses: [
      'Multibacillary leprosy (WHO MDT: Rifampin + Dapsone + Clofazimine for 12 months)',
      'Paucibacillary leprosy (WHO MDT: Rifampin + Dapsone for 6 months)',
      'Erythema nodosum leprosum / Type 2 lepra reaction (Clofazimine + Thalidomide/Corticosteroids)',
    ],
    contraindications: [
      'G6PD deficiency & severe anemia (Dapsone — hemolytic anemia/methemoglobinemia)',
      'Active hepatic disease (Rifampin, Ethionamide)',
    ],
    adverseEffects: [
      'Hemolytic anemia, methemoglobinemia & DDS/Dapsone syndrome (Dapsone)',
      'Red-brown / copper skin discoloration & ichthyosis (Clofazimine)',
      'Orange body secretions & potent CYP induction (Rifampin)',
    ],
    keyDifferences: 'Rifampin is the single most potent bactericidal drug against M. leprae (monthly supervised dose renders patients non-infectious within days); Clofazimine suppresses Type 2 ENL reactions.',
    mbbsPoints: [
      'Screen G6PD before starting Dapsone; treat methemoglobinemia with Methylene Blue IV',
      'Minocycline, Ofloxacin & Clarithromycin form alternative ROM regimen for single-lesion/rifampicin-resistant leprosy',
    ],
    drugIds: ['dapsone', 'clofazimine', 'rifampicin', 'ethionamide', 'ofloxacin', 'moxifloxacin', 'minocycline', 'clarithromycin'],
  },
];

// Multi-level tree diagrams matching EVERY uploaded textbook flowchart word-for-word.
const EXACT_CLASSIFICATION_TREES = {
  'antibacterial-moa-classification': {
    title: 'MECHANISM OF ACTION OF ANTIBACTERIAL DRUGS',
    theme: 'red',
    branches: [
      {
        label: 'Inhibit cell wall synthesis',
        tone: 'peach',
        drugs: ['Penicillins', 'Cephalosporins', 'Carbapenems', 'Monobactams', 'Vancomycin', 'Cycloserine', 'Bacitracin'],
      },
      {
        label: 'Cause leakage from cell membranes',
        tone: 'peach',
        drugs: ['Polymyxin', 'Colistin', 'Bacitracin', 'Amphotericin B'],
      },
      {
        label: 'Inhibit protein synthesis',
        tone: 'peach',
        drugs: ['Tetracyclines', 'Chloramphenicol', 'Erythromycin', '(other macrolides)', 'Clindamycin', 'Linezolid'],
      },
      {
        label: 'Cause misreading of m-RNA → affect permeability',
        tone: 'peach',
        drugs: [
          { groupTitle: 'Aminoglycosides', items: ['Streptomycin', 'Gentamicin'], suffix: 'others' },
        ],
      },
      {
        label: 'Inhibit DNA gyrase',
        tone: 'peach',
        drugs: ['Ciprofloxacin', '(Other fluoroquinolones)'],
      },
      {
        label: 'Interfere with DNA function',
        tone: 'peach',
        drugs: ['Rifampin'],
      },
      {
        label: 'Interfere with intermediary metabolism',
        tone: 'peach',
        drugs: ['Sulfonamides', 'Sulfones', 'Trimethoprim', 'Pyrimethamine', 'Para amino-salicylic acid', 'Metronidazole'],
      },
    ],
  },

  anticoagulants: {
    title: 'ANTICOAGULANTS',
    theme: 'red',
    branches: [
      {
        label: 'Parenteral anticoagulants',
        tone: 'red',
        children: [
          {
            label: 'Indirect thrombin inhibitors',
            tone: 'peach',
            drugs: [
              'Heparin (unfractionated)',
              { groupTitle: 'Low molecular weight heparins', items: ['Enoxaparin', 'Reviparin', 'Nadroparin', 'Dalteparin', 'Parnaparin', 'Ardeparin'] },
              'Fondaparinux',
              'Danaparoid',
            ],
          },
          {
            label: 'Direct thrombin inhibitors',
            tone: 'peach',
            drugs: ['Bivalirudin', 'Argatroban'],
          },
        ],
      },
      {
        label: 'Oral anticoagulants',
        tone: 'red',
        children: [
          {
            label: 'Vit K antagonists',
            tone: 'peach',
            drugs: ['Bishydroxycoumarin (dicumarol)', 'Warfarin sod.', 'Acenocoumarol (Nicoumalone)', 'Ethyl biscoumacetate'],
          },
          {
            label: 'Direct factor Xa inhibitor',
            tone: 'peach',
            drugs: ['Rivaroxaban', 'Apixaban'],
          },
          {
            label: 'Oral direct thrombin inhibitor',
            tone: 'peach',
            drugs: ['Dabigatran etexilate'],
          },
        ],
      },
    ],
  },

  'antiplatelet-drugs': {
    title: 'ANTIPLATELET DRUGS',
    subtitle: '(Antithrombotic drugs)',
    theme: 'red',
    branches: [
      { label: 'Thromboxane synthesis inhibitor', tone: 'peach', drugs: ['Aspirin'] },
      { label: 'Platelet cAMP enhancer', tone: 'peach', drugs: ['Dipyridamole'] },
      { label: 'P2Y12 receptor blockers', tone: 'peach', drugs: ['Ticlopidine', 'Clopidogrel', 'Prasugrel', 'Ticagrelor'] },
      { label: 'GP IIB/IIIA antagonists', tone: 'peach', drugs: ['Abciximab', 'Eptifibatide', 'Tirofiban'] },
    ],
  },

  'thrombolytic-drugs': {
    title: 'THROMBOLYTIC DRUGS',
    theme: 'red',
    branches: [
      { label: 'Streptokinase', tone: 'peach', drugs: ['Streptokinase'] },
      { label: 'Urokinase', tone: 'peach', drugs: ['Urokinase'] },
      { label: 'Anistreplase', tone: 'peach', drugs: ['Anistreplase'] },
      { label: 'Tissue Plasminogen Activators (t-PA)', tone: 'peach', drugs: ['Alteplase', 'Reteplase', 'Tenecteplase'] },
    ],
  },

  'asthma-bronchodilators': {
    title: 'DRUGS FOR BRONCHIAL ASTHMA',
    theme: 'red',
    branches: [
      { label: 'Leukotriene antagonists', tone: 'red', drugs: ['Montelukast', 'Zafirlukast'] },
      {
        label: 'Bronchodilators',
        tone: 'red',
        children: [
          {
            label: 'β2 Sympathomimetics',
            tone: 'peach',
            drugs: ['Salbutamol', 'Terbutaline', 'Bambuterol', 'Salmeterol', 'Formoterol'],
          },
          {
            label: 'Methylxanthines',
            tone: 'peach',
            drugs: ['Theophylline', 'Aminophylline', 'Choline theophyllinate', 'Hydroxyethyl theophylline', 'Doxophylline'],
          },
          {
            label: 'Anticholinergics',
            tone: 'peach',
            drugs: ['Ipratropium Br.', 'Tiotropium Br.'],
          },
        ],
      },
      { label: 'Mast cell stabilizers', tone: 'red', drugs: ['Sod. cromoglycate', 'Ketotifen'] },
      {
        label: 'Corticosteroids',
        tone: 'red',
        children: [
          {
            label: 'Systemic',
            tone: 'peach',
            drugs: ['Hydrocortisone', 'Prednisolone', 'Other glucocorticoids'],
          },
          {
            label: 'Inhalational',
            tone: 'peach',
            drugs: ['Beclomethasone dipropionate', 'Budesonide', 'Fluticasone propionate', 'Flunisolide', 'Ciclesonide'],
          },
        ],
      },
      { label: 'Anti-IgE antibody', tone: 'red', drugs: ['Omalizumab'] },
    ],
  },

  antidiabetics: {
    title: 'ORAL ANTIDIABETIC DRUGS',
    theme: 'blue',
    branches: [
      {
        label: 'Enhance Insulin secretion',
        tone: 'red',
        children: [
          {
            label: 'KATP channel blockers',
            tone: 'peach',
            children: [
              {
                label: 'Sulfonylureas',
                tone: 'peach',
                drugs: ['Tolbutamide', 'Glibenclamide', 'Glipizide', 'Gliclazide', 'Glimepiride'],
              },
              {
                label: 'Meglitinide / Phenylalanine analogues',
                tone: 'peach',
                drugs: ['Repaglinide', 'Nateglinide'],
              },
            ],
          },
          {
            label: 'Dipeptidyl peptidase-4 (DPP-4) inhibitors',
            tone: 'peach',
            drugs: ['Sitagliptin', 'Vildagliptin', 'Saxagliptin', 'Alogliptin', 'Linagliptin'],
          },
        ],
      },
      {
        label: 'Overcome insulin resistance',
        tone: 'red',
        children: [
          { label: 'Biguanide (AMPK activator)', tone: 'peach', drugs: ['Metformin'] },
          { label: 'Thiazolidinedione (PPAR-γ activator)', tone: 'peach', drugs: ['Pioglitazone'] },
        ],
      },
      {
        label: 'Miscellaneous drugs',
        tone: 'red',
        children: [
          { label: 'α-Glucosidase inhibitors', tone: 'peach', drugs: ['Acarbose', 'Miglitol', 'Voglibose'] },
          { label: 'Amylin analogue', tone: 'peach', drugs: ['Pramlintide'] },
          { label: 'Dopamine D2 agonist', tone: 'peach', drugs: ['Bromocriptine'] },
          { label: 'Sod-glucose cotransport-2 (SGLT-2) inhibitor', tone: 'peach', drugs: ['Dapagliflozin'] },
        ],
      },
    ],
  },

  'antianginal-drugs': {
    title: 'ANTIANGINAL DRUGS',
    theme: 'red',
    branches: [
      {
        label: 'Nitrates',
        tone: 'red',
        children: [
          { label: 'Short acting', tone: 'peach', drugs: ['Glyceryl trinitrate', 'Isosorbide dinitrate (sublingual)'] },
          {
            label: 'Long acting',
            tone: 'peach',
            drugs: ['Isosorbide dinitrate (oral)', 'Isosorbide mononitrate', 'Erythrityl tetranitrate', 'Pentaerythritol tetranitrate'],
          },
        ],
      },
      { label: 'β-blockers', tone: 'red', drugs: ['Propranolol', 'Metoprolol', 'Atenolol', '(others)'] },
      { label: 'Calcium channel blockers', tone: 'red', drugs: ['Verapamil', 'Diltiazem', 'Amlodipine', '(others)'] },
      { label: 'Pot. channel opener', tone: 'red', drugs: ['Nicorandil'] },
      { label: 'Other antianginal drugs', tone: 'red', drugs: ['Trimetazidine', 'Ranolazine', 'Ivabradine', 'Dipyridamole'] },
    ],
  },

  'antiviral-drugs': {
    title: 'ANTIVIRAL DRUGS (Non-retroviral)',
    theme: 'red',
    branches: [
      {
        label: 'Anti-herpes virus drugs',
        tone: 'red',
        drugs: ['Idoxuridine', 'Trifluridine', 'Acyclovir', 'Valacyclovir', 'Famciclovir', 'Ganciclovir', 'Valganciclovir', 'Cidofovir', 'Foscarnet'],
      },
      {
        label: 'Anti-influenza virus drugs',
        tone: 'red',
        drugs: ['Amantadine', 'Rimantadine', 'Oseltamivir', 'Zanamivir', 'Peramivir'],
      },
      {
        label: 'Anti-hepatitis virus drugs',
        tone: 'red',
        children: [
          {
            label: 'For hepatitis B',
            tone: 'peach',
            drugs: ['Lamivudine', 'Entecavir', 'Adefovir dipivoxil', 'Tenofovir', 'Telbivudine'],
          },
          {
            label: 'For hepatitis C',
            tone: 'peach',
            drugs: ['Ribavirin', 'Interferon α', 'Sofosbuvir', 'Simeprevir', 'Daclatasvir', 'Ledipasvir', 'Velpatasvir'],
          },
        ],
      },
    ],
  },

  'antiarrhythmic-drugs': {
    title: 'ANTIARRHYTHMIC DRUGS',
    subtitle: 'Antiarrhythmic drugs',
    theme: 'red',
    footerNote: 'PSVT: Paroxysmal supraventricular tachycardia',
    branches: [
      {
        label: 'Class I — Membrane stabilizing agents',
        tone: 'red',
        children: [
          { label: '(A) Moderately decrease dv/dt of 0 phase', tone: 'peach', drugs: ['Quinidine', 'Procainamide', 'Disopyramide'] },
          { label: '(B) Little decrease in dv/dt of 0 phase', tone: 'peach', drugs: ['Lidocaine', 'Mexiletine'] },
          { label: '(C) Marked decrease in dv/dt of 0 phase', tone: 'peach', drugs: ['Propafenone', 'Flecainide'] },
        ],
      },
      { label: 'Class II — Antiadrenergic agents', tone: 'red', drugs: ['Propranolol', 'Esmolol'] },
      { label: 'Class III — Agents widening action potential', tone: 'red', drugs: ['Amiodarone', 'Dronedarone', 'Sotalol (class II as well)', 'Dofetilide', 'Ibutilide'] },
      { label: 'Class IV — Calcium channel blockers', tone: 'red', drugs: ['Verapamil', 'Diltiazem'] },
      { label: 'Drugs for PSVT', tone: 'peach', drugs: ['Adenosine', 'Digoxin'] },
    ],
  },

  'antitubercular-drugs': {
    title: 'ANTITUBERCULAR DRUGS',
    theme: 'red',
    footerNote: 'An alternative grouping of antitubercular drugs reflecting hierarchy in efficacy/priority in use has also been done.',
    branches: [
      {
        label: 'First line drugs',
        tone: 'red',
        drugs: ['Isoniazid', 'Rifampin', 'Pyrazinamide', 'Ethambutol', 'Streptomycin'],
      },
      {
        label: 'Second line drugs',
        tone: 'red',
        children: [
          {
            label: 'Fluoroquinolones',
            tone: 'peach',
            drugs: ['Ofloxacin', 'Levofloxacin', 'Moxifloxacin', 'Ciprofloxacin'],
          },
          {
            label: 'Other oral drugs',
            tone: 'peach',
            drugs: ['Ethionamide', 'Prothionamide', 'Cycloserine', 'Terizidone', 'Paraamino-salicylic acid (PAS)', 'Rifabutin', 'Rifapentine'],
          },
          {
            label: 'Injectable drugs',
            tone: 'peach',
            drugs: ['Kanamycin', 'Amikacin', 'Capreomycin'],
          },
        ],
      },
    ],
  },

  'antileprotic-drugs': {
    title: 'ANTILEPROTIC DRUGS',
    theme: 'red',
    branches: [
      { label: 'Sulfone', tone: 'peach', drugs: ['Dapsone'] },
      { label: 'Phenazine derivative', tone: 'peach', drugs: ['Clofazimine'] },
      { label: 'Antitubercular drugs', tone: 'peach', drugs: ['Rifampin', 'Ethionamide'] },
      { label: 'Other antibiotics', tone: 'peach', drugs: ['Ofloxacin', 'Moxifloxacin', 'Minocycline', 'Clarithromycin'] },
    ],
  },

  'antifungal-drugs': {
    title: 'CLASSIFICATION OF ANTIFUNGAL AGENTS',
    subtitle: 'ANTIFUNGAL DRUGS',
    theme: 'red',
    branches: [
      {
        label: 'Antibiotics',
        tone: 'red',
        children: [
          { label: 'Polyenes', tone: 'peach', drugs: ['Amphotericin B', 'Nystatin', 'Hamycin'] },
          { label: 'Echinocandins', tone: 'peach', drugs: ['Caspofungin', 'Micafungin', 'Anidulafungin'] },
          { label: 'Heterocyclic benzofuran', tone: 'peach', drugs: ['Griseofulvin'] },
        ],
      },
      { label: 'Antimetabolite', tone: 'red', drugs: ['Flucytosine'] },
      {
        label: 'Azoles',
        tone: 'red',
        children: [
          {
            label: 'Imidazoles',
            tone: 'peach',
            children: [
              { label: 'Topical', tone: 'peach', drugs: ['Clotrimazole', 'Econazole', 'Miconazole', 'Oxiconazole'] },
              { label: 'Systemic', tone: 'peach', drugs: ['Ketoconazole'] },
            ],
          },
          { label: 'Triazoles', tone: 'peach', drugs: ['Fluconazole', 'Itraconazole', 'Voriconazole', 'Posaconazole'] },
        ],
      },
      { label: 'Allylamine', tone: 'red', drugs: ['Terbinafine'] },
      {
        label: 'Topical agents',
        tone: 'red',
        drugs: ['Tolnaftate', 'Undecylenic acid', 'Benzoic acid', 'Ciclopirox olamine', 'Butenafine', 'Quiniodochlor', 'Sod. thiosulfate'],
      },
    ],
  },

  'antihypertensive-drugs': {
    charts: [
      {
        title: 'ANTIHYPERTENSIVE DRUGS (1)',
        theme: 'red',
        branches: [
          {
            label: 'Diuretics',
            tone: 'red',
            children: [
              { label: 'Thiazides', tone: 'peach', drugs: ['Hydrochlorothiazide', 'Chlorthalidone', 'Indapamide'] },
              { label: 'High ceiling', tone: 'peach', drugs: ['Furosemide', '(others)'] },
              { label: 'Aldo. antag.', tone: 'peach', drugs: ['Spironolactone', 'Eplerenone'] },
            ],
          },
          {
            label: 'Renin-angiotensin system inhibitors',
            tone: 'red',
            children: [
              { label: 'ACE inhibitors', tone: 'peach', drugs: ['Captopril', 'Enalapril', 'Lisinopril', 'Perindopril', 'Ramipril', 'Fosinopril', 'Quinapril', 'Trandolapril'] },
              { label: 'Angiotensin (AT1) receptor blockers', tone: 'peach', drugs: ['Losartan', 'Candesartan', 'Valsartan', 'Telmisartan', 'Irbesartan', 'Olmesartan'] },
              { label: 'Direct renin inhibitor', tone: 'peach', drugs: ['Aliskiren'] },
            ],
          },
          {
            label: 'Sympathetic inhibitors',
            tone: 'red',
            children: [
              { label: 'β-adrenergic blockers', tone: 'peach', drugs: ['Propranolol', 'Metoprolol', 'Atenolol', '(others)'] },
              { label: 'α + β adrenergic blockers', tone: 'peach', drugs: ['Labetalol', 'Carvedilol'] },
              { label: 'α-adrenergic blockers', tone: 'peach', drugs: ['Prazosin', 'Terazosin', 'Doxazosin', 'Phentolamine'] },
              { label: 'Central sympatholytics', tone: 'peach', drugs: ['Clonidine', 'Methyldopa'] },
            ],
          },
        ],
      },
      {
        title: 'ANTIHYPERTENSIVE DRUGS (2)',
        theme: 'red',
        branches: [
          {
            label: 'Calcium channel blockers',
            tone: 'red',
            children: [
              { label: 'Phenyl-alkylamine', tone: 'peach', drugs: ['Verapamil'] },
              { label: 'Benzothiazepine', tone: 'peach', drugs: ['Diltiazem'] },
              { label: 'Dihydropyridines', tone: 'peach', drugs: ['Nifedipine', 'Felodipine', 'Amlodipine', 'Cilnidipine', 'Lacidipine', 'Lercanidipine', 'Benidipine', 'Nicardipine'] },
            ],
          },
          {
            label: 'Vasodilators',
            tone: 'red',
            children: [
              { label: 'Arteriolar dilator', tone: 'peach', drugs: ['Hydralazine', 'Minoxidil'] },
              { label: 'Arteriolar + venodilator', tone: 'peach', drugs: ['Nitroprusside sod.'] },
            ],
          },
        ],
      },
    ],
  },

  'congestive-heart-failure-drugs': {
    title: 'DRUGS FOR CONGESTIVE HEART FAILURE',
    theme: 'red',
    branches: [
      {
        label: 'Inotropic drugs',
        tone: 'red',
        children: [
          { label: 'Cardiac glycosides', tone: 'peach', drugs: ['Digoxin', 'Ouabain'] },
          { label: 'Sympathomimetic inotropes', tone: 'peach', drugs: ['Dobutamine', 'Dopamine'] },
          { label: 'Phosphodiesterase-3 inhibitors', tone: 'peach', drugs: ['Inamrinone', 'Milrinone'] },
        ],
      },
      {
        label: 'Diuretics',
        tone: 'red',
        children: [
          { label: 'High ceiling', tone: 'peach', drugs: ['Furosemide', 'Bumetanide'] },
          { label: 'Thiazide / Thiazide-like', tone: 'peach', drugs: ['Hydrochlorothiazide', 'Metolazone', 'Xipamide'] },
        ],
      },
      {
        label: 'Renin-angiotensin system & MRA blockers',
        tone: 'red',
        children: [
          { label: 'ACE inhibitors', tone: 'peach', drugs: ['Enalapril', 'Ramipril'] },
          { label: 'ARBs', tone: 'peach', drugs: ['Losartan', 'Candesartan'] },
          { label: 'Aldosterone antagonists', tone: 'peach', drugs: ['Spironolactone', 'Eplerenone'] },
        ],
      },
      {
        label: 'β-Adrenergic blockers',
        tone: 'red',
        drugs: ['Metoprolol', 'Bisoprolol', 'Nebivolol', 'Carvedilol'],
      },
      {
        label: 'Vasodilators',
        tone: 'red',
        children: [
          { label: 'Venodilators', tone: 'peach', drugs: ['Nitroglycerin', 'Isosorbide dinitrate'] },
          { label: 'Arteriolar & mixed dilators', tone: 'peach', drugs: ['Hydralazine', 'Sodium nitroprusside'] },
        ],
      },
    ],
  },

  'alpha-blockers': {
    title: 'α RECEPTOR ANTAGONISTS',
    subtitle: 'Adrenergic Antagonists — Alpha Branch',
    theme: 'red',
    branches: [
      { label: 'Nonselective', tone: 'blue', drugs: ['Phenoxybenzamine', 'Phentolamine', 'Tolazoline'] },
      { label: 'α1-selective', tone: 'blue', drugs: ['Prazosin', 'Terazosin', 'Doxazosin', 'Alfuzosin', 'Tamsulosin', 'Indoramin', 'Urapidil', 'Bunazosin'] },
      { label: 'α2-selective', tone: 'blue', drugs: ['Yohimbine'] },
    ],
  },

  'beta-blockers': {
    title: 'β RECEPTOR ANTAGONISTS',
    subtitle: 'Adrenergic Antagonists — Beta Branch',
    theme: 'red',
    footerNote: 'Drugs marked with (*) also block α1 receptors.',
    branches: [
      { label: 'Nonselective (First Generation)', tone: 'blue', drugs: ['Nadolol', 'Penbutolol', 'Pindolol', 'Propranolol', 'Timolol', 'Sotalol', 'Levobunolol', 'Metipranolol'] },
      { label: 'β1-selective (Second Generation)', tone: 'blue', drugs: ['Acebutolol', 'Atenolol', 'Bisoprolol', 'Esmolol', 'Metoprolol'] },
      { label: 'Nonselective (Third Generation)', tone: 'blue', drugs: ['Carteolol', 'Carvedilol *', 'Bucindolol', 'Labetalol *'] },
      { label: 'β1-selective (Third Generation)', tone: 'blue', drugs: ['Betaxolol', 'Celiprolol', 'Nebivolol'] },
    ],
  },

  'sedative-hypnotics-anxiolytics': {
    charts: [
      {
        title: 'BENZODIAZEPINES',
        theme: 'blue',
        branches: [
          {
            label: 'Based on Duration of Action',
            tone: 'blue',
            children: [
              { label: 'Short-acting', tone: 'blue', drugs: ['Triazolam', 'Midazolam', 'Oxazepam', 'Brotizolam'] },
              { label: 'Intermediate-acting', tone: 'blue', drugs: ['Lorazepam', 'Temazepam', 'Alprazolam', 'Estazolam'] },
              { label: 'Long-acting', tone: 'blue', drugs: ['Diazepam', 'Clonazepam', 'Chlordiazepoxide', 'Flurazepam', 'Nitrazepam'] },
            ],
          },
          {
            label: 'Based on Therapeutic Use',
            tone: 'blue',
            children: [
              { label: 'Anxiolytics', tone: 'blue', drugs: ['Diazepam', 'Lorazepam', 'Alprazolam'] },
              { label: 'Hypnotics', tone: 'blue', drugs: ['Triazolam', 'Temazepam', 'Flurazepam'] },
              { label: 'Anticonvulsants', tone: 'blue', drugs: ['Clonazepam', 'Diazepam'] },
              { label: 'Muscle Relaxants', tone: 'blue', drugs: ['Diazepam'] },
            ],
          },
          {
            label: 'Based on Chemical Structure',
            tone: 'peach',
            children: [
              { label: '1,4-Benzodiazepines', tone: 'blue', drugs: ['Diazepam', 'Lorazepam', 'Alprazolam'] },
              { label: '1,5-Benzodiazepines', tone: 'blue', drugs: ['Clobazam'] },
              { label: 'Triazolobenzodiazepines', tone: 'blue', drugs: ['Alprazolam', 'Triazolam'] },
              { label: 'Pre-anesthetic', tone: 'peach', drugs: ['Midazolam'] },
            ],
          },
        ],
      },
      {
        title: 'BARBITURATES & NON-BZD HYPNOTICS',
        theme: 'red',
        branches: [
          { label: 'Ultra-short acting Barbiturates', tone: 'peach', drugs: ['Thiopentone sodium', 'Methohexital'] },
          { label: 'Short / Intermediate Barbiturates', tone: 'peach', drugs: ['Pentobarbital', 'Secobarbital', 'Amobarbital'] },
          { label: 'Long acting Barbiturate', tone: 'peach', drugs: ['Phenobarbitone'] },
          { label: 'Non-BZD Z-Drugs & Antagonist', tone: 'blue', drugs: ['Zolpidem', 'Zopiclone', 'Eszopiclone', 'Zaleplon', 'Flumazenil'] },
        ],
      },
    ],
  },

  'antiepileptic-drugs': {
    title: 'ANTIEPILEPTIC DRUGS',
    theme: 'red',
    footerNote: 'By seizure type — Tonic-clonic/focal: Phenytoin, Carbamazepine, Valproate. Absence: Ethosuximide, Valproate. Myoclonic: Valproate, Levetiracetam. Status epilepticus: Lorazepam, Diazepam, then Phenytoin.',
    branches: [
      { label: 'Barbiturate', tone: 'peach', drugs: ['Phenobarbitone'] },
      { label: 'Deoxybarbiturate', tone: 'peach', drugs: ['Primidone'] },
      { label: 'Hydantoin', tone: 'peach', drugs: ['Phenytoin', 'Fosphenytoin'] },
      { label: 'Iminostilbene', tone: 'peach', drugs: ['Carbamazepine', 'Oxcarbazepine', 'Eslicarbazepine'] },
      { label: 'Succinimide', tone: 'peach', drugs: ['Ethosuximide'] },
      { label: 'Aliphatic carboxylic acid', tone: 'peach', drugs: ['Valproate sod (Valproic acid)', 'Divalproex'] },
      { label: 'Benzodiazepines', tone: 'peach', drugs: ['Clonazepam', 'Diazepam', 'Lorazepam', 'Clobazam'] },
      { label: 'Phenyltriazine', tone: 'peach', drugs: ['Lamotrigine'] },
      { label: 'Newer drugs', tone: 'peach', drugs: ['Topiramate', 'Zonisamide', 'Levetiracetam', 'Vigabatrin', 'Tiagabine', 'Lacosamide'] },
      { label: 'Cyclic GABA analogues', tone: 'peach', drugs: ['Gabapentin', 'Pregabalin'] },
    ],
  },

  'cholinergic-agonists': {
    title: 'CHOLINERGIC AGONISTS',
    theme: 'blue',
    branches: [
      {
        label: 'Direct Acting',
        tone: 'blue',
        drugs: ['Acetylcholine', 'Pilocarpine', 'Bethanechol', 'Methacholine', 'Carbachol'],
      },
      {
        label: 'Indirect Acting (Anticholinesterases)',
        tone: 'blue',
        children: [
          {
            label: 'Reversible — Lipid Soluble (Crosses BBB)',
            tone: 'teal',
            drugs: ['Physostigmine', 'Tacrine', 'Donepezil', 'Rivastigmine', 'Galantamine'],
          },
          {
            label: 'Reversible — Water Soluble (Peripheral)',
            tone: 'teal',
            drugs: ['Neostigmine', 'Pyridostigmine', 'Edrophonium'],
          },
          {
            label: 'Irreversible (Organophosphates & Carbamates)',
            tone: 'red',
            drugs: ['Malathion', 'Parathion', 'DFP', 'Chlorpyrifos', 'Echothiophate', 'Sarin', 'Carbaryl', 'Propoxur', 'Aldicarb'],
          },
        ],
      },
    ],
  },

  'anticholinergic-drugs': {
    title: 'CHOLINERGIC ANTAGONISTS (ANTICHOLINERGIC DRUGS)',
    theme: 'blue',
    branches: [
      {
        label: 'Nonselective Muscarinic Antagonists',
        tone: 'red',
        drugs: ['Atropine', 'Hyoscine (Scopolamine)', 'Homatropine'],
      },
      {
        label: 'Selective Muscarinic Receptor Antagonists',
        tone: 'blue',
        children: [
          { label: 'M1-Selective', tone: 'teal', drugs: ['Pirenzepine', 'Telenzepine', 'Trihexyphenidyl'] },
          { label: 'M2 & M4-Selective', tone: 'teal', drugs: ['Methoctramine', 'Himbacine'] },
          { label: 'M3-Selective', tone: 'teal', drugs: ['Hexahydrosiladifenidol', '4-DAMP', 'Oxybutynin', 'Tolterodine', 'Solifenacin', 'Darifenacin'] },
        ],
      },
      {
        label: 'Clinical Antimuscarinics (Inhaled, Mydriatic & Antispasmodic)',
        tone: 'blue',
        drugs: ['Ipratropium Br.', 'Tiotropium Br.', 'Tropicamide', 'Cyclopentolate', 'Glycopyrrolate', 'Dicyclomine', 'Benztropine'],
      },
    ],
  },

  'adrenergic-agonists': {
    title: 'ADRENERGIC AGONISTS (SYMPATHOMIMETICS)',
    theme: 'blue',
    branches: [
      {
        label: 'Direct-Acting Adrenergic Agonists',
        tone: 'blue',
        children: [
          {
            label: 'Selective (α1, α2, β1, β2, β3)',
            tone: 'teal',
            drugs: ['Phenylephrine', 'Clonidine', 'Methyldopa', 'Dobutamine', 'Salbutamol', 'Terbutaline', 'Mirabegron'],
          },
          {
            label: 'Non-Selective (α & β)',
            tone: 'teal',
            drugs: ['Oxymetazoline', 'Isoprenaline', 'Adrenaline (Epinephrine)', 'Noradrenaline (Norepinephrine)', 'Dopamine'],
          },
        ],
      },
      {
        label: 'Mixed-Acting',
        tone: 'peach',
        drugs: ['Ephedrine', 'Pseudoephedrine', 'Metaraminol'],
      },
      {
        label: 'Indirect-Acting',
        tone: 'peach',
        drugs: ['Amphetamine', 'Tyramine', 'Cocaine', 'Selegiline', 'Entacapone'],
      },
    ],
  },

  antidepressants: {
    title: 'ANTIDEPRESSANTS',
    theme: 'blue',
    branches: [
      {
        label: 'Reversible inhibitors of MAO-A (RIMAs)',
        tone: 'blue',
        drugs: ['Moclobemide', 'Clorgyline'],
      },
      {
        label: 'Tricyclic antidepressants (TCAs)',
        tone: 'blue',
        children: [
          {
            label: 'NA + 5-HT reuptake inhibitors',
            tone: 'blue',
            drugs: ['Imipramine', 'Amitriptyline', 'Trimipramine', 'Doxepin', 'Dothiepin', 'Clomipramine'],
          },
          {
            label: 'Predominantly NA reuptake inhibitors',
            tone: 'blue',
            drugs: ['Desipramine', 'Nortriptyline', 'Reboxetine'],
          },
        ],
      },
      {
        label: 'Selective serotonin reuptake inhibitors (SSRIs)',
        tone: 'blue',
        drugs: ['Fluoxetine', 'Fluvoxamine', 'Paroxetine', 'Sertraline', 'Citalopram', 'Escitalopram', 'Dapoxetine'],
      },
      {
        label: 'Atypical antidepressants',
        tone: 'teal',
        drugs: ['Trazodone', 'Mianserin', 'Mirtazapine', 'Bupropion', 'Amoxapine', 'Tianeptine', 'Amineptine'],
      },
      {
        label: 'Serotonin and noradrenaline reuptake inhibitors (SNRIs)',
        tone: 'teal',
        drugs: ['Venlafaxine', 'Desvenlafaxine', 'Duloxetine'],
      },
    ],
  },

  'antipsychotics-mood-stabilizers': {
    title: 'ANTIPSYCHOTIC DRUGS',
    subtitle: '(Neuroleptic drugs)',
    theme: 'red',
    branches: [
      {
        label: 'Phenothiazines',
        tone: 'red',
        children: [
          { label: 'Aliphatic side chain', tone: 'peach', drugs: ['Chlorpromazine', 'Triflupromazine'] },
          { label: 'Piperidine side chain', tone: 'peach', drugs: ['Thioridazine'] },
          { label: 'Piperazine side chain', tone: 'peach', drugs: ['Trifluoperazine', 'Fluphenazine'] },
        ],
      },
      {
        label: 'Thioxanthine',
        tone: 'peach',
        drugs: ['Flupenthixol'],
      },
      {
        label: 'Butyrophenones',
        tone: 'blue',
        drugs: ['Haloperidol', 'Trifluperidol', 'Penfluridol'],
      },
      {
        label: 'Other heterocyclic compounds',
        tone: 'teal',
        drugs: ['Pimozide', 'Loxapine', 'Levosulpiride'],
      },
      {
        label: 'Atypical antipsychotics',
        tone: 'teal',
        drugs: ['Clozapine', 'Risperidone', 'Olanzapine', 'Quetiapine', 'Aripiprazole', 'Ziprasidone', 'Amisulpiride', 'Zotepine'],
      },
    ],
  },

  'general-anesthetics': {
    title: 'GENERAL ANAESTHETICS',
    theme: 'red',
    branches: [
      {
        label: 'Inhalational',
        tone: 'red',
        children: [
          { label: 'Gas', tone: 'red', drugs: ['Nitrous oxide'] },
          { label: 'Volatile liquids', tone: 'red', drugs: ['Ether', 'Halothane', 'Isoflurane', 'Desflurane', 'Sevoflurane'] },
        ],
      },
      {
        label: 'Intravenous',
        tone: 'red',
        children: [
          { label: 'Fast acting drugs', tone: 'red', drugs: ['Thiopentone sod.', 'Methohexitone sod.', 'Propofol', 'Etomidate'] },
          {
            label: 'Slower acting drugs',
            tone: 'red',
            children: [
              { label: 'Benzodiazepines', tone: 'red', drugs: ['Diazepam', 'Lorazepam', 'Midazolam'] },
              { label: 'Opioid analgesic', tone: 'red', drugs: ['Fentanyl', 'Remifentanil'] },
              { label: 'Dissociative anaesthetic', tone: 'red', drugs: ['Ketamine'] },
            ],
          },
        ],
      },
    ],
  },

  'local-anesthetics': {
    title: 'LOCAL ANAESTHETICS',
    theme: 'red',
    footerNote: 'Remember: Amides have two "i"s in the name (lidocaine, bupivacaine); esters have one (procaine).',
    branches: [
      {
        label: 'Injectable anaesthetic',
        tone: 'red',
        children: [
          { label: 'Low potency, short duration', tone: 'red', drugs: ['Procaine', 'Chloroprocaine'] },
          { label: 'Intermediate potency and duration', tone: 'red', drugs: ['Lidocaine (Lignocaine)', 'Prilocaine'] },
          { label: 'High potency, long duration', tone: 'red', drugs: ['Tetracaine', 'Bupivacaine', 'Levobupivacaine', 'Ropivacaine', 'Dibucaine'] },
        ],
      },
      {
        label: 'Surface anaesthetic',
        tone: 'red',
        children: [
          { label: 'Soluble', tone: 'red', drugs: ['Cocaine', 'Lidocaine', 'Tetracaine', 'Proparacaine'] },
          { label: 'Insoluble', tone: 'red', drugs: ['Benzocaine', 'Butylamino-benzoate', 'Oxethazaine'] },
        ],
      },
    ],
  },

  'opioid-analgesics-antagonists': {
    title: 'OPIOIDS',
    subtitle: 'Drugs that bind opioid receptors and have morphine-like activity',
    theme: 'blue',
    branches: [
      { label: 'Opiates (Derivatives of Opium)', tone: 'blue', drugs: ['Morphine', 'Codeine', 'Thebaine'] },
      { label: 'Semi-synthetics (Substituted derivatives of morphine or codeine)', tone: 'blue', drugs: ['Hydromorphone', 'Oxymorphone', 'Levorphanol', 'Oxycodone', 'Hydrocodone'] },
      {
        label: 'Synthetics (Non-morphinans)',
        tone: 'blue',
        children: [
          { label: 'Phenylpiperidines', tone: 'peach', drugs: ['Meperidine', 'Fentanyl', 'Sufentanil', 'Alfentanil', 'Remifentanil'] },
          { label: 'Diphenylpropylamines', tone: 'peach', drugs: ['Methadone', 'Propoxyphene', 'Dextromethorphan'] },
          { label: 'Complex Analgesics', tone: 'peach', drugs: ['Tramadol', 'Tapentadol'] },
        ],
      },
      {
        label: 'Related Classes (Special Profiles: Agonist/Antagonist Profile)',
        tone: 'red',
        children: [
          { label: 'Agonist / Antagonists', tone: 'peach', drugs: ['Nalbuphine', 'Butorphanol', 'Pentazocine'] },
          { label: 'Partial Agonist', tone: 'peach', drugs: ['Buprenorphine'] },
          { label: 'Antagonists', tone: 'peach', drugs: ['Naloxone', 'Naltrexone'] },
        ],
      },
      { label: 'Endogenous Opioids (Natural peptides)', tone: 'teal', drugs: ['Enkephalin', 'Endorphin', 'Dynorphin'] },
    ],
  },

  'nsaids-analgesics': {
    title: 'NONSTEROIDAL ANTIINFLAMMATORY DRUGS / ANTIPYRETIC-ANALGESICS',
    theme: 'red',
    branches: [
      {
        label: 'Preferential COX-2 inhibitors',
        tone: 'red',
        drugs: ['Nimesulide', 'Diclofenac', 'Aceclofenac', 'Meloxicam', 'Etodolac'],
      },
      {
        label: 'Nonselective COX inhibitors',
        tone: 'red',
        children: [
          { label: 'Salicylates', tone: 'peach', drugs: ['Aspirin'] },
          { label: 'Propionic acid derivatives', tone: 'peach', drugs: ['Ibuprofen', 'Naproxen', 'Ketoprofen', 'Flurbiprofen'] },
          { label: 'Fenamate', tone: 'peach', drugs: ['Mefenamic acid'] },
          { label: 'Enolic acid derivatives', tone: 'peach', drugs: ['Piroxicam', 'Tenoxicam'] },
          { label: 'Acetic acid derivatives', tone: 'peach', drugs: ['Ketorolac', 'Indomethacin', 'Nabumetone'] },
          { label: 'Pyrazolone derivatives', tone: 'peach', drugs: ['Phenylbutazone', 'Oxyphenbutazone', 'Propyphenazone'] },
        ],
      },
      {
        label: 'Selective COX-2 inhibitors',
        tone: 'red',
        drugs: ['Celecoxib', 'Etoricoxib', 'Parecoxib'],
      },
      {
        label: 'Analgesic-antipyretics with poor antiinflammatory action',
        tone: 'red',
        children: [
          { label: 'Para-aminophenol derivative', tone: 'peach', drugs: ['Paracetamol (Acetaminophen)'] },
          { label: 'Benzoxazocine derivative', tone: 'peach', drugs: ['Nefopam'] },
        ],
      },
    ],
  },
};

module.exports = {
  EXACT_STANDALONE_CLASSIFICATIONS,
  EXACT_CLASSIFICATION_TREES,
};
