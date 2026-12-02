                            
                           
                                              

export const LAB_PROFILES = {
  cbc: {
    title: 'Complete Blood Count (CBC)',
    parameters: [
      ['hemoglobin', 'Hemoglobin', 'g/dL'],
      ['rbc', 'RBC Count', '×10⁶/µL'],
      ['wbc', 'Total WBC Count', '×10³/µL'],
      ['platelets', 'Platelet Count', '×10³/µL'],
      ['hematocrit', 'Hematocrit (PCV)', '%'],
      ['mcv', 'MCV', 'fL'],
      ['mch', 'MCH', 'pg'],
      ['mchc', 'MCHC', 'g/dL'],
      ['neutrophils', 'Neutrophils', '%'],
      ['lymphocytes', 'Lymphocytes', '%'],
      ['monocytes', 'Monocytes', '%'],
      ['eosinophils', 'Eosinophils', '%'],
      ['basophils', 'Basophils', '%'],
    ],
  },

  lft: {
    title: 'Liver Function Test (LFT)',
    parameters: [
      ['alt', 'ALT (SGPT)', 'U/L'],
      ['ast', 'AST (SGOT)', 'U/L'],
      ['alp', 'Alkaline Phosphatase', 'U/L'],
      ['ggt', 'GGT', 'U/L'],
      ['bilirubin_total', 'Total Bilirubin', 'mg/dL'],
      ['bilirubin_direct', 'Direct Bilirubin', 'mg/dL'],
      ['albumin', 'Albumin', 'g/dL'],
      ['total_protein', 'Total Protein', 'g/dL'],
    ],
  },

  kft: {
    title: 'Kidney Function Test (KFT)',
    parameters: [
      ['creatinine', 'Serum Creatinine', 'mg/dL'],
      ['urea', 'Blood Urea', 'mg/dL'],
      ['bun', 'Blood Urea Nitrogen (BUN)', 'mg/dL'],
      ['uric_acid', 'Uric Acid', 'mg/dL'],
      ['sodium', 'Sodium', 'mmol/L'],
      ['potassium', 'Potassium', 'mmol/L'],
      ['chloride', 'Chloride', 'mmol/L'],
      ['egfr', 'eGFR', 'mL/min/1.73m²'],
    ],
  },

  lipid_profile: {
    title: 'Lipid Profile',
    parameters: [
      ['total_cholesterol', 'Total Cholesterol', 'mg/dL'],
      ['triglycerides', 'Triglycerides', 'mg/dL'],
      ['hdl', 'HDL Cholesterol', 'mg/dL'],
      ['ldl', 'LDL Cholesterol', 'mg/dL'],
      ['vldl', 'VLDL Cholesterol', 'mg/dL'],
      [
        'cholesterol_hdl_ratio',
        'Total Cholesterol / HDL Ratio',
        '',
      ],
    ],
  },

  blood_sugar: {
    title: 'Blood Glucose',
    parameters: [
      ['fasting_glucose', 'Fasting Glucose', 'mg/dL'],
      ['random_glucose', 'Random Glucose', 'mg/dL'],
      [
        'postprandial_glucose',
        '2-hour Postprandial Glucose',
        'mg/dL',
      ],
      ['hba1c', 'HbA1c (when ordered)', '%'],
    ],
  },

  urine_routine: {
    title: 'Urine Routine Examination',
    parameters: [
      ['colour', 'Colour', ''],
      ['appearance', 'Appearance', ''],
      ['specific_gravity', 'Specific Gravity', ''],
      ['ph', 'pH', ''],
      ['protein', 'Protein', ''],
      ['glucose', 'Glucose', ''],
      ['ketones', 'Ketones', ''],
      ['blood', 'Blood', ''],
      ['nitrite', 'Nitrite', ''],
      ['leukocyte_esterase', 'Leukocyte Esterase', ''],
      ['rbc_hpf', 'RBC / HPF', '/HPF'],
      ['pus_cells_hpf', 'Pus Cells / HPF', '/HPF'],
      ['epithelial_cells_hpf', 'Epithelial Cells / HPF', '/HPF'],
      ['casts', 'Casts', ''],
      ['crystals', 'Crystals', ''],
    ],
  },
};

                                                   

export function profileForTest(testName) {
  const name = String(testName || '')
    .toLowerCase()
    .trim();

  if (
    /\bcbc\b|complete blood count|full blood count|\bfbc\b/.test(name)
  ) {
    return 'cbc';
  }

  if (/\blft\b|liver function/.test(name)) {
    return 'lft';
  }

  if (
    /\bkft\b|kidney function|renal function|\brft\b/.test(name)
  ) {
    return 'kft';
  }

  if (/lipid|cholesterol profile/.test(name)) {
    return 'lipid_profile';
  }

  if (
    /blood sugar|blood glucose|\bfbs\b|\brbs\b|\bhba1c\b/.test(name)
  ) {
    return 'blood_sugar';
  }

  if (
    /urine routine|urine examination|urinalysis|urine r\/e/.test(name)
  ) {
    return 'urine_routine';
  }

  return null;
}

                       
                                                

export function blankParameters(profile) {
  return (
    LAB_PROFILES[profile]?.parameters || []
  ).map(([key, name, unit]) => ({
    key,
    name,
    unit,
    value: '',
    reference_range: '',
    flag: 'not_assessed',
  }));
}