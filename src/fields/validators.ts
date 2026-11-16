// A custom `validate` replaces Payload's default one, including the `required` check, so we redo it.
const check =
  (test: (v: string) => boolean, message: string) =>
  (value: unknown, { required }: { required?: boolean } = {}): true | string => {
    if (value === null || value === undefined || value === '') return required ? 'Champ obligatoire.' : true
    return typeof value === 'string' && test(value) ? true : message
  }

export const validateTime = check((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'Format HH:MM (ex. 19:30).')

export const validateDay = check(
  (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)),
  'Format AAAA-MM-JJ.',
)

export const validateHexColor = check((v) => /^#[0-9a-fA-F]{6}$/.test(v), 'Couleur au format #RRGGBB.')

export const validateTimezone = check(
  (v) => Intl.supportedValuesOf('timeZone').includes(v),
  'Fuseau horaire inconnu (ex. Europe/Paris).',
)

export const validatePhone = check((v) => /^[+0-9 ().-]{6,20}$/.test(v), 'Numéro de téléphone invalide.')
