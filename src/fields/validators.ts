// A custom `validate` replaces Payload's default one, including the `required` check, so we redo it.
const check =
  (test: (v: string) => boolean, message: string) =>
  (value: unknown, { required }: { required?: boolean } = {}): true | string => {
    if (value === null || value === undefined || value === '') return required ? 'Champ obligatoire.' : true
    return typeof value === 'string' && test(value) ? true : message
  }

export const validateTime = check((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'Format HH:MM (ex. 19:30).')

type ServiceTimes = { siblingData: { opens?: string; closes?: string } }

/** Closing time: may be earlier than the opening for a service that ends after midnight, never equal. */
export const validateCloses = (value: unknown, args: ServiceTimes & { required?: boolean }): true | string => {
  const format = validateTime(value, args)
  if (format !== true) return format
  return value === args.siblingData.opens ? 'La fermeture doit différer de l’ouverture.' : true
}

/** Last seating: on the opening day, between the opening and the closing (or midnight if it closes the next day). */
export const validateLastSeating = (value: unknown, args: ServiceTimes & { required?: boolean }): true | string => {
  const format = validateTime(value, args)
  if (format !== true || typeof value !== 'string') return format
  const { opens, closes } = args.siblingData
  if (opens && value < opens) return 'Doit être après l’ouverture, le même jour (même si le service finit après minuit).'
  if (opens && closes && closes > opens && value > closes) return 'Doit être avant la fermeture.'
  return true
}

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
