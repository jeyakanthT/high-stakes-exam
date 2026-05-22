-- Seed 15 NEET practice questions (5 per subject: physics, chemistry, biology)
INSERT INTO public.questions
  (id, exam, subject, chapter, difficulty, language_code, prompt, options, correct_option, explanation)
VALUES
  -- Physics
  ('phy-001','NEET','physics','Laws of Motion',2,'en',
   'A body of mass 5 kg is acted upon by a net force of 20 N. What is its acceleration?',
   '{"A":"2 m/s²","B":"4 m/s²","C":"100 m/s²","D":"0.25 m/s²"}','B',
   'Newton''s second law: F = ma → a = F/m = 20 / 5 = 4 m/s².'),

  ('phy-002','NEET','physics','Work, Energy and Power',2,'en',
   'A 10 kg object is lifted to a height of 5 m (g = 10 m/s²). What is the work done against gravity?',
   '{"A":"500 J","B":"50 J","C":"5000 J","D":"250 J"}','A',
   'W = mgh = 10 × 10 × 5 = 500 J.'),

  ('phy-003','NEET','physics','Ray Optics',2,'en',
   'A concave mirror has a focal length of 20 cm. What is its radius of curvature?',
   '{"A":"10 cm","B":"20 cm","C":"40 cm","D":"5 cm"}','C',
   'Radius of curvature R = 2f = 2 × 20 = 40 cm.'),

  ('phy-004','NEET','physics','Electric Charges and Fields',3,'en',
   'Coulomb''s constant (k) in SI units is approximately equal to:',
   '{"A":"8.85 × 10⁻¹² N·m²/C²","B":"6.67 × 10⁻¹¹ N·m²/kg²","C":"9 × 10⁹ N·m²/C²","D":"1.6 × 10⁻¹⁹ C"}','C',
   'k = 1 / (4πε₀) ≈ 9 × 10⁹ N·m²/C². The other values are the permittivity of free space, gravitational constant, and elementary charge respectively.'),

  ('phy-005','NEET','physics','Oscillations',3,'en',
   'The time period of a simple pendulum depends on which of the following?',
   '{"A":"Mass of the bob","B":"Amplitude of oscillation","C":"Length of the pendulum","D":"Material of the bob"}','C',
   'T = 2π√(L/g). The time period depends only on the length L and acceleration due to gravity g, not on mass, amplitude, or material.'),

  -- Chemistry
  ('che-001','NEET','chemistry','Periodic Classification of Elements',1,'en',
   'The electronic configuration 2, 8, 8, 2 corresponds to which element?',
   '{"A":"Mg","B":"Ca","C":"Sr","D":"Ba"}','B',
   'Calcium (Ca, Z = 20) has the configuration 2, 8, 8, 2. Mg has Z = 12 (2, 8, 2).'),

  ('che-002','NEET','chemistry','Some Basic Concepts of Chemistry',1,'en',
   'The number of atoms present in 1 mole of any element is:',
   '{"A":"6.022 × 10²²","B":"6.022 × 10²³","C":"6.022 × 10²⁴","D":"1.66 × 10⁻²⁴"}','B',
   'Avogadro''s number Nₐ = 6.022 × 10²³ mol⁻¹. One mole of any substance contains exactly Nₐ entities.'),

  ('che-003','NEET','chemistry','Chemical Bonding and Molecular Structure',2,'en',
   'Which of the following elements has the highest electronegativity?',
   '{"A":"Oxygen","B":"Nitrogen","C":"Fluorine","D":"Chlorine"}','C',
   'Fluorine (F, χ = 3.98 on the Pauling scale) is the most electronegative element in the periodic table.'),

  ('che-004','NEET','chemistry','Thermodynamics',3,'en',
   'For a spontaneous process at constant temperature and pressure, the Gibbs free energy change (ΔG) must be:',
   '{"A":"ΔG > 0","B":"ΔG = 0","C":"ΔG < 0","D":"ΔG ≥ 0"}','C',
   'A process is spontaneous when ΔG < 0 at constant T and P. ΔG = 0 indicates equilibrium; ΔG > 0 means non-spontaneous.'),

  ('che-005','NEET','chemistry','Organic Chemistry: Basic Principles',1,'en',
   'Which functional group is characteristic of alcohols?',
   '{"A":"—COOH","B":"—OH","C":"—NH₂","D":"—CHO"}','B',
   'Alcohols contain the hydroxyl group (—OH) attached to a carbon. —COOH is carboxyl (acids), —NH₂ is amino (amines), —CHO is aldehyde.'),

  -- Biology
  ('bio-001','NEET','biology','Cell: The Unit of Life',1,'en',
   'Which organelle is called the ''powerhouse of the cell''?',
   '{"A":"Nucleus","B":"Mitochondria","C":"Ribosome","D":"Golgi body"}','B',
   'Mitochondria synthesise ATP via cellular respiration, supplying most of the cell''s energy — hence ''powerhouse of the cell''.'),

  ('bio-002','NEET','biology','Molecular Basis of Inheritance',3,'en',
   'A point mutation that changes a codon but does NOT alter the amino acid incorporated is called a:',
   '{"A":"Missense mutation","B":"Nonsense mutation","C":"Silent mutation","D":"Frameshift mutation"}','C',
   'Silent (synonymous) mutations change a base pair but the new codon still codes for the same amino acid due to codon degeneracy.'),

  ('bio-003','NEET','biology','Photosynthesis in Higher Plants',2,'en',
   'Which gas is released as a by-product during the light-dependent reactions of photosynthesis?',
   '{"A":"CO₂","B":"N₂","C":"O₂","D":"H₂"}','C',
   'During the light reactions, water molecules are split (photolysis) to produce electrons, protons, and O₂. The oxygen is released into the atmosphere.'),

  ('bio-004','NEET','biology','Body Fluids and Circulation',2,'en',
   'Which chamber of the human heart receives oxygenated blood directly from the lungs?',
   '{"A":"Right atrium","B":"Right ventricle","C":"Left atrium","D":"Left ventricle"}','C',
   'Oxygenated blood from the lungs returns via the pulmonary veins to the left atrium, then passes to the left ventricle before being pumped to the body.'),

  ('bio-005','NEET','biology','Ecosystem',2,'en',
   'In a food chain, the organisms at the first trophic level are always:',
   '{"A":"Herbivores","B":"Carnivores","C":"Producers (autotrophs)","D":"Decomposers"}','C',
   'Producers (green plants and other autotrophs) form the first trophic level because they fix solar energy into organic compounds via photosynthesis.')

ON CONFLICT (id) DO NOTHING;
