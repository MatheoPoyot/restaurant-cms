import type { FontKey, ThemeKey, Weekday } from '@/fields/options'
import type { Locale } from '@/i18n/locales'

// Demo content. Every name, address and phone number is fictional.
type L = { fr: string } & Partial<Record<Locale, string>>
type LList = { fr: string[] } & Partial<Record<Locale, string[]>>

type SeedDish = {
  key: string
  name: L
  description: L
  prices: { amount: number; label?: L }[]
  extras?: { amount: number; label: L }[]
  allergens?: string[]
  diets?: string[]
  /** File name in src/seed/photos, without .jpg. */
  photo?: string
}

type SeedPhoto = { file: string; alt: L }

export type SeedRestaurant = {
  name: string
  slug: string
  color: string
  font: FontKey
  theme: ThemeKey
  locales: Locale[]
  mode: 'manual' | 'auto'
  slotMinutes: '15' | '30' | '60'
  capacity: number
  cuisine: L
  tagline: L
  about: L
  cover: SeedPhoto
  gallery: SeedPhoto[]
  address: string
  phone: string
  coords: [number, number]
  services: { label: L; days: Weekday[]; opens: string; lastSeating: string; closes: string }[]
  dishes: SeedDish[]
  menus: { title: L; days?: Weekday[]; from?: string; until?: string; sections: { title: L; dishes: string[] }[] }[]
  setMenu: { name: L; description: L; price: number; courses: { title: L; dishes: string[] }[] }
  posts: { slug: string; kind: 'news' | 'event'; title: L; excerpt: L; body: LList; photo: string }[]
}

const TUE_SAT: Weekday[] = ['tue', 'wed', 'thu', 'fri', 'sat']
const EVERY_DAY: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const MON_SAT: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const lunch = { fr: 'Midi', en: 'Lunch', it: 'Pranzo' }
const dinner = { fr: 'Soir', en: 'Dinner', it: 'Cena' }

export const RESTAURANTS: SeedRestaurant[] = [
  {
    name: 'Le Petit Bistrot',
    slug: 'le-petit-bistrot',
    color: '#7c2d12',
    font: 'playfair',
    theme: 'brasserie',
    cuisine: { fr: 'Bistrot lyonnais', en: 'Lyon bistro' },
    locales: ['fr', 'en'],
    mode: 'manual',
    slotMinutes: '30',
    capacity: 20,
    tagline: { fr: 'Cuisine de marché, vins natures et nappes à carreaux', en: 'Market cooking, natural wines and checkered tablecloths' },
    about: {
      fr: 'Depuis 1998, notre bistrot de quartier sert une cuisine de saison avec les produits des maraîchers voisins.\nLa carte change chaque semaine, l’ardoise chaque jour.',
      en: 'Since 1998, our neighbourhood bistro has served seasonal food made with produce from nearby growers.\nThe menu changes every week, the chalkboard every day.',
    },
    cover: { file: 'bistrot-salle', alt: { fr: 'Salle du bistrot aux tons chauds', en: 'Warm-toned bistro dining room' } },
    gallery: [
      { file: 'bistrot-terrasse', alt: { fr: 'La terrasse sur la rue', en: 'The street terrace' } },
      { file: 'bistrot-service', alt: { fr: 'La salle pendant le service', en: 'The dining room during service' } },
      { file: 'bistrot-boeuf', alt: { fr: 'Bœuf bourguignon', en: 'Beef bourguignon' } },
    ],
    address: '12 rue des Lilas\n69001 Lyon',
    phone: '04 00 00 00 01',
    coords: [45.7676, 4.8344],
    services: [
      { label: lunch, days: TUE_SAT, opens: '12:00', lastSeating: '13:45', closes: '14:30' },
      { label: dinner, days: TUE_SAT, opens: '19:00', lastSeating: '21:30', closes: '22:30' },
    ],
    dishes: [
      { key: 'oeuf', name: { fr: 'Œuf parfait, crème de champignons', en: 'Slow-cooked egg, mushroom cream' }, description: { fr: 'Œuf bio cuit à 64 °C, champignons des bois.', en: 'Organic egg cooked at 64 °C, wild mushrooms.' }, prices: [{ amount: 9 }], allergens: ['eggs', 'milk'], diets: ['vegetarian', 'gluten-free'] , photo: 'bistrot-oeuf' },
      { key: 'terrine', name: { fr: 'Terrine de campagne maison', en: 'Homemade country terrine' }, description: { fr: 'Pickles et pain au levain.', en: 'Pickles and sourdough bread.' }, prices: [{ amount: 8.5 }], allergens: ['gluten', 'mustard', 'sulphites'] , photo: 'bistrot-terrine' },
      { key: 'boeuf', name: { fr: 'Bœuf bourguignon', en: 'Beef bourguignon' }, description: { fr: 'Mijoté 7 heures, purée de pommes de terre.', en: 'Simmered for 7 hours, mashed potatoes.' }, prices: [{ amount: 21 }], allergens: ['milk', 'celery', 'sulphites'] , photo: 'bistrot-boeuf' },
      { key: 'quenelle', name: { fr: 'Quenelle de brochet, sauce Nantua', en: 'Pike quenelle, Nantua sauce' }, description: { fr: 'La spécialité lyonnaise.', en: 'The Lyon classic.' }, prices: [{ amount: 19.5 }], allergens: ['gluten', 'eggs', 'fish', 'crustaceans', 'milk'] , photo: 'bistrot-quenelle' },
      { key: 'risotto', name: { fr: 'Risotto de petit épeautre aux légumes', en: 'Einkorn risotto with vegetables' }, description: { fr: 'Légumes du marché, parmesan.', en: 'Market vegetables, parmesan.' }, prices: [{ amount: 17 }], allergens: ['gluten', 'milk'], diets: ['vegetarian'] , photo: 'bistrot-risotto' },
      { key: 'tarte', name: { fr: 'Tarte fine aux pommes', en: 'Thin apple tart' }, description: { fr: 'Glace vanille.', en: 'Vanilla ice cream.' }, prices: [{ amount: 8 }], allergens: ['gluten', 'milk', 'eggs'], diets: ['vegetarian'] , photo: 'bistrot-tarte' },
      { key: 'vin', name: { fr: 'Côtes-du-Rhône nature', en: 'Natural Côtes-du-Rhône' }, description: { fr: 'Domaine des Fous, rouge.', en: 'Domaine des Fous, red.' }, prices: [{ amount: 6, label: { fr: 'Verre', en: 'Glass' } }, { amount: 32, label: { fr: 'Bouteille', en: 'Bottle' } }], allergens: ['sulphites'], diets: ['vegan'] , photo: 'bistrot-vin' },
    ],
    menus: [
      {
        title: { fr: 'La carte', en: 'À la carte' },
        sections: [
          { title: { fr: 'Entrées', en: 'Starters' }, dishes: ['oeuf', 'terrine'] },
          { title: { fr: 'Plats', en: 'Mains' }, dishes: ['boeuf', 'quenelle', 'risotto'] },
          { title: { fr: 'Desserts', en: 'Desserts' }, dishes: ['tarte'] },
        ],
      },
      { title: { fr: 'Les vins', en: 'Wines' }, days: TUE_SAT, from: '19:00', until: '22:30', sections: [{ title: { fr: 'Rouges', en: 'Reds' }, dishes: ['vin'] }] },
    ],
    setMenu: {
      name: { fr: 'Formule du midi', en: 'Lunch set menu' },
      description: { fr: 'Du mardi au vendredi midi.', en: 'Tuesday to Friday, lunchtime.' },
      price: 19.5,
      courses: [
        { title: { fr: 'Entrée', en: 'Starter' }, dishes: ['oeuf', 'terrine'] },
        { title: { fr: 'Plat', en: 'Main' }, dishes: ['boeuf', 'risotto'] },
      ],
    },
    posts: [
      { slug: 'nouvelle-carte-automne', kind: 'news', title: { fr: 'La carte d’automne est arrivée', en: 'The autumn menu is here' }, excerpt: { fr: 'Champignons, courges et gibier font leur retour.', en: 'Mushrooms, squash and game are back.' }, body: { fr: ['Champignons, courges et gibier font leur grand retour à la carte.', 'Venez goûter notre nouveau lièvre à la royale !'], en: ['Mushrooms, squash and game are back on the menu.', 'Come and try our new hare à la royale!'] } , photo: 'bistrot-champignons' },
      { slug: 'soiree-beaujolais', kind: 'event', title: { fr: 'Soirée Beaujolais nouveau', en: 'Beaujolais Nouveau night' }, excerpt: { fr: 'Dégustation avec le vigneron et assiette de charcuterie.', en: 'Tasting with the winemaker and a charcuterie board.' }, body: { fr: ['Le vigneron vient nous présenter sa cuvée 2026.', 'Réservation conseillée.'], en: ['The winemaker comes to present his 2026 vintage.', 'Booking recommended.'] } , photo: 'bistrot-degustation' },
    ],
  },
  {
    name: 'Pizzeria Nonna',
    slug: 'pizzeria-nonna',
    color: '#b3261e',
    font: 'fraunces',
    theme: 'trattoria',
    cuisine: { fr: 'Pizzeria napolitaine', en: 'Neapolitan pizzeria', it: 'Pizzeria napoletana' },
    locales: ['fr', 'it', 'en'],
    mode: 'auto',
    slotMinutes: '30',
    capacity: 16,
    tagline: { fr: 'Pâte maturée 48 h et four à bois', en: '48-hour dough and a wood-fired oven', it: 'Impasto maturato 48 ore e forno a legna' },
    about: {
      fr: 'Les recettes de notre grand-mère napolitaine, avec des produits importés directement de Campanie.',
      en: 'Our Neapolitan grandmother’s recipes, with produce imported straight from Campania.',
      it: 'Le ricette della nostra nonna napoletana, con prodotti importati direttamente dalla Campania.',
    },
    cover: { file: 'pizzeria-four-neuf', alt: { fr: 'Four à bois de la pizzeria', en: 'The pizzeria’s wood-fired oven', it: 'Il forno a legna della pizzeria' } },
    gallery: [
      { file: 'pizzeria-pizzaiolo', alt: { fr: 'Le pizzaiolo au four', en: 'The pizzaiolo at the oven', it: 'Il pizzaiolo al forno' } },
      { file: 'pizzeria-enfournement', alt: { fr: 'Une pizza dans le four à bois', en: 'A pizza in the wood-fired oven', it: 'Una pizza nel forno a legna' } },
      { file: 'pizzeria-margherita-2', alt: { fr: 'Margherita tout juste sortie du four', en: 'A margherita fresh from the oven', it: 'Margherita appena sfornata' } },
    ],
    address: '3 place du Marché\n13002 Marseille',
    phone: '04 00 00 00 02',
    coords: [43.2965, 5.3698],
    services: [
      { label: lunch, days: EVERY_DAY, opens: '12:00', lastSeating: '14:00', closes: '14:30' },
      { label: dinner, days: EVERY_DAY, opens: '19:00', lastSeating: '22:00', closes: '23:00' },
    ],
    dishes: [
      { key: 'margherita', name: { fr: 'Margherita', en: 'Margherita', it: 'Margherita' }, description: { fr: 'Tomate San Marzano, fior di latte, basilic.', en: 'San Marzano tomato, fior di latte, basil.', it: 'Pomodoro San Marzano, fior di latte, basilico.' }, prices: [{ amount: 11 }], extras: [{ amount: 3, label: { fr: 'Burrata', en: 'Burrata', it: 'Burrata' } }], allergens: ['gluten', 'milk'], diets: ['vegetarian'] , photo: 'pizzeria-margherita' },
      { key: 'diavola', name: { fr: 'Diavola', en: 'Diavola', it: 'Diavola' }, description: { fr: 'Salami piquant, tomate, mozzarella.', en: 'Spicy salami, tomato, mozzarella.', it: 'Salame piccante, pomodoro, mozzarella.' }, prices: [{ amount: 13 }], allergens: ['gluten', 'milk'], diets: ['spicy'] , photo: 'pizzeria-diavola' },
      { key: 'marinara', name: { fr: 'Marinara', en: 'Marinara', it: 'Marinara' }, description: { fr: 'Tomate, ail, origan, huile d’olive.', en: 'Tomato, garlic, oregano, olive oil.', it: 'Pomodoro, aglio, origano, olio d’oliva.' }, prices: [{ amount: 9 }], allergens: ['gluten'], diets: ['vegan'] , photo: 'pizzeria-marinara' },
      { key: 'tiramisu', name: { fr: 'Tiramisù', en: 'Tiramisu', it: 'Tiramisù' }, description: { fr: 'La recette de Nonna.', en: 'Nonna’s recipe.', it: 'La ricetta della Nonna.' }, prices: [{ amount: 7 }], allergens: ['gluten', 'eggs', 'milk'], diets: ['vegetarian'] , photo: 'pizzeria-tiramisu' },
      { key: 'chianti', name: { fr: 'Chianti Classico', en: 'Chianti Classico', it: 'Chianti Classico' }, description: { fr: 'Rouge, Toscane.', en: 'Red, Tuscany.', it: 'Rosso, Toscana.' }, prices: [{ amount: 6, label: { fr: 'Verre', en: 'Glass', it: 'Calice' } }, { amount: 29, label: { fr: 'Bouteille', en: 'Bottle', it: 'Bottiglia' } }], allergens: ['sulphites'], diets: ['vegan'] , photo: 'pizzeria-chianti' },
    ],
    menus: [
      {
        title: { fr: 'Pizzas & desserts', en: 'Pizzas & desserts', it: 'Pizze e dolci' },
        sections: [
          { title: { fr: 'Pizzas rouges', en: 'Red pizzas', it: 'Pizze rosse' }, dishes: ['margherita', 'diavola', 'marinara'] },
          { title: { fr: 'Desserts', en: 'Desserts', it: 'Dolci' }, dishes: ['tiramisu'] },
          { title: { fr: 'Vins', en: 'Wines', it: 'Vini' }, dishes: ['chianti'] },
        ],
      },
    ],
    setMenu: {
      name: { fr: 'Menu Bambino', en: 'Kids’ menu', it: 'Menù Bambino' },
      description: { fr: 'Pour les moins de 10 ans.', en: 'For children under 10.', it: 'Per i bambini sotto i 10 anni.' },
      price: 10,
      courses: [
        { title: { fr: 'Pizza', en: 'Pizza', it: 'Pizza' }, dishes: ['margherita'] },
        { title: { fr: 'Dessert', en: 'Dessert', it: 'Dolce' }, dishes: ['tiramisu'] },
      ],
    },
    posts: [
      { slug: 'nouveau-four', kind: 'news', title: { fr: 'Notre nouveau four est arrivé', en: 'Our new oven has arrived', it: 'È arrivato il nostro nuovo forno' }, excerpt: { fr: 'Construit à la main à Naples.', en: 'Hand-built in Naples.', it: 'Costruito a mano a Napoli.' }, body: { fr: ['Construit à la main à Naples, il cuit une pizza en 90 secondes.'], en: ['Hand-built in Naples, it bakes a pizza in 90 seconds.'], it: ['Costruito a mano a Napoli, cuoce una pizza in 90 secondi.'] } , photo: 'pizzeria-four' },
      { slug: 'atelier-pizza-enfants', kind: 'event', title: { fr: 'Atelier pizza pour les enfants', en: 'Pizza workshop for kids', it: 'Laboratorio di pizza per bambini' }, excerpt: { fr: 'Les petits chefs mettent la main à la pâte.', en: 'Little chefs get their hands in the dough.', it: 'I piccoli chef mettono le mani in pasta.' }, body: { fr: ['Un samedi par mois, nos pizzaïolos accueillent les enfants de 6 à 12 ans.'], en: ['One Saturday a month, our pizzaioli welcome children aged 6 to 12.'], it: ['Un sabato al mese, i nostri pizzaioli accolgono i bambini dai 6 ai 12 anni.'] } , photo: 'pizzeria-pelle' },
    ],
  },
  {
    name: 'Sakura Ramen',
    slug: 'sakura-ramen',
    color: '#be185d',
    font: 'cormorant',
    theme: 'minimal',
    cuisine: { fr: 'Comptoir à ramen', en: 'Ramen counter' },
    locales: ['fr', 'en'],
    mode: 'auto',
    slotMinutes: '15',
    capacity: 10,
    tagline: { fr: 'Bouillons mijotés 12 heures, nouilles faites maison', en: 'Broths simmered for 12 hours, homemade noodles' },
    about: {
      fr: 'Un comptoir de 24 places où l’on prépare les nouilles chaque matin.',
      en: 'A 24-seat counter where noodles are made fresh every morning.',
    },
    cover: { file: 'ramen-comptoir', alt: { fr: 'Les cuisiniers au comptoir', en: 'The cooks at the counter' } },
    gallery: [
      { file: 'ramen-salle', alt: { fr: 'La salle en bois', en: 'The wooden dining room' } },
      { file: 'ramen-bol', alt: { fr: 'Un bol de ramen garni', en: 'A loaded bowl of ramen' } },
      { file: 'ramen-facade', alt: { fr: 'La façade du restaurant', en: 'The restaurant front' } },
    ],
    address: '45 rue Sainte-Anne\n75002 Paris',
    phone: '01 00 00 00 03',
    coords: [48.8667, 2.3364],
    services: [
      { label: lunch, days: MON_SAT, opens: '11:45', lastSeating: '14:00', closes: '14:30' },
      { label: dinner, days: MON_SAT, opens: '18:30', lastSeating: '21:45', closes: '22:30' },
    ],
    dishes: [
      { key: 'tonkotsu', name: { fr: 'Tonkotsu ramen', en: 'Tonkotsu ramen' }, description: { fr: 'Bouillon de porc, chashu, œuf mariné.', en: 'Pork broth, chashu, marinated egg.' }, prices: [{ amount: 15 }], extras: [{ amount: 2, label: { fr: 'Œuf mariné', en: 'Marinated egg' } }, { amount: 3, label: { fr: 'Nouilles en plus', en: 'Extra noodles' } }], allergens: ['gluten', 'eggs', 'soy', 'sesame'] , photo: 'ramen-tonkotsu' },
      { key: 'miso-vegan', name: { fr: 'Miso ramen vegan', en: 'Vegan miso ramen' }, description: { fr: 'Bouillon de légumes et miso, tofu grillé.', en: 'Vegetable and miso broth, grilled tofu.' }, prices: [{ amount: 14 }], allergens: ['gluten', 'soy', 'sesame'], diets: ['vegan'] , photo: 'ramen-miso' },
      { key: 'tantan', name: { fr: 'Tantanmen', en: 'Tantanmen' }, description: { fr: 'Bouillon épicé au sésame, porc haché.', en: 'Spicy sesame broth, minced pork.' }, prices: [{ amount: 15.5 }], allergens: ['gluten', 'soy', 'sesame', 'peanuts'], diets: ['spicy'] , photo: 'ramen-tantan' },
      { key: 'gyoza', name: { fr: 'Gyoza (5 pièces)', en: 'Gyoza (5 pieces)' }, description: { fr: 'Porc et chou, sauce ponzu.', en: 'Pork and cabbage, ponzu sauce.' }, prices: [{ amount: 6.5 }], allergens: ['gluten', 'soy'] , photo: 'ramen-gyoza' },
      { key: 'mochi', name: { fr: 'Mochi glacé', en: 'Mochi ice cream' }, description: { fr: 'Matcha ou sésame noir.', en: 'Matcha or black sesame.' }, prices: [{ amount: 5 }], allergens: ['milk', 'sesame'], diets: ['vegetarian', 'gluten-free'] , photo: 'ramen-mochi' },
    ],
    menus: [
      {
        title: { fr: 'Ramen & co', en: 'Ramen & more' },
        sections: [
          { title: { fr: 'Ramen', en: 'Ramen' }, dishes: ['tonkotsu', 'miso-vegan', 'tantan'] },
          { title: { fr: 'À côté', en: 'Sides' }, dishes: ['gyoza'] },
          { title: { fr: 'Desserts', en: 'Desserts' }, dishes: ['mochi'] },
        ],
      },
    ],
    setMenu: {
      name: { fr: 'Set du midi', en: 'Lunch set' },
      description: { fr: 'Ramen + gyoza + boisson.', en: 'Ramen + gyoza + drink.' },
      price: 18,
      courses: [
        { title: { fr: 'Ramen', en: 'Ramen' }, dishes: ['tonkotsu', 'miso-vegan', 'tantan'] },
        { title: { fr: 'Accompagnement', en: 'Side' }, dishes: ['gyoza'] },
      ],
    },
    posts: [
      { slug: 'ramen-vegan', kind: 'news', title: { fr: 'Un ramen 100 % végétal', en: 'A 100% plant-based ramen' }, excerpt: { fr: 'Notre nouveau miso vegan est à la carte.', en: 'Our new vegan miso is on the menu.' }, body: { fr: ['Après des mois d’essais, notre bouillon miso végétal est enfin prêt.'], en: ['After months of testing, our plant-based miso broth is finally ready.'] } , photo: 'ramen-miso' },
      { slug: 'soiree-sake', kind: 'event', title: { fr: 'Dégustation de sakés', en: 'Sake tasting' }, excerpt: { fr: 'Cinq sakés accompagnés de bouchées.', en: 'Five sakes paired with small bites.' }, body: { fr: ['Cinq sakés d’artisans japonais, accompagnés de bouchées du chef.'], en: ['Five craft sakes from Japan, paired with small bites from the chef.'] } , photo: 'ramen-sake' },
    ],
  },
]
