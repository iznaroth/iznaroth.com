export const cls = (...parts) => parts.filter(Boolean).join(' ');

export const PARENT_FONT_CLASS = {
  'MIDLAND COUNCIL (XII)': 'midland',
  'INDEPENDENTS': 'independents',
  'THE UNMORTAL LEAGUE': 'unmortal',
  'SALÍRAN DYNASTIES': 'salir',
  'DRAIDIC PACT': 'draid',
  'FAR-NORTHERN ENCLAVE': 'enclave',
  'THE THIRD MANDATE OF POWER': 'mandate',
  'THE FRONTIER': 'frontier',
  'ESOTERICS': 'esoterics',
};

export const LEGIBILITY_OVERRIDE = {
  'MIDLAND COUNCIL (XII)': 'frontier', 
  'INDEPENDENTS': 'independents',
  'THE UNMORTAL LEAGUE': 'unmortal',
  'SALÍRAN DYNASTIES': 'salir',
  'DRAIDIC PACT': 'draid',
  'FAR-NORTHERN ENCLAVE': 'enclave',
  'THE THIRD MANDATE OF POWER': 'mandate',
  'THE FRONTIER': 'frontier',
  'ESOTERICS': 'esoterics',
}

//export const parentFontClass = name => PARENT_FONT_CLASS[name] ?? '';

export function parentFontClass(name, legibilityOverride){
  return legibilityOverride ? LEGIBILITY_OVERRIDE[name] : PARENT_FONT_CLASS[name] ?? '';
}
