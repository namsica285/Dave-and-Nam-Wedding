// Destination photographs. All from Unsplash under the Unsplash License (free to use, credit appreciated).
// Each was registered as a download through the Unsplash API when chosen (Nov 2026). Photo.astro fetches the cropped
// sizes at build time and serves copies from our own domain (Unsplash License allows this), credit kept under each. `bg` is the photo's dominant colour, shown while it loads.
type T = { en: string; vi: string };
export type Photo = {
  src: string;          // images.unsplash.com base URL, no query
  page: string;         // the photo's page on Unsplash
  by: string;           // photographer name
  profile: string;      // photographer's Unsplash profile
  alt: T;
  cap: T;
  bg: string;
  focus?: string;       // imgix crop focus, e.g. 'top', 'entropy' or 'focalpoint&fp-y=0.4'
};

const u = (id: string) => `https://images.unsplash.com/photo-${id}`;
const p = (user: string) => `https://unsplash.com/@${user}`;

export const photos = {
  morning: {
    src: u('1762572799976-9a87539e0644'),
    page: 'https://unsplash.com/photos/cquP0Gp7rRA',
    by: 'Royce Fonseca', profile: p('casunshine0508'),
    alt: { en: 'Sunlight spilling over a desert ridge, with a saguaro standing in the brush below.', vi: 'Nắng sớm tràn qua sườn núi sa mạc, một cây saguaro đứng giữa bụi cây bên dưới.' },
    cap: { en: 'First light over the Sonoran Desert', vi: 'Nắng sớm trên sa mạc Sonoran' },
    bg: '#c9a46a',
    focus: 'focalpoint&fp-x=0.5&fp-y=0.36',
  },
  saguaro: {
    src: u('1762572813434-ce8e91fb3c72'),
    page: 'https://unsplash.com/photos/HWQn_J7nxj4',
    by: 'Royce Fonseca', profile: p('casunshine0508'),
    alt: { en: 'A single saguaro against a pale pink and blue sky.', vi: 'Một cây saguaro dưới bầu trời hồng nhạt và xanh nhạt.' },
    cap: { en: 'The saguaro grows wild only in the Sonoran Desert', vi: 'Saguaro chỉ mọc hoang ở sa mạc Sonoran' },
    bg: '#c9b8c4',
  },
  flowers: {
    src: u('1687975919606-4e73e99ac5a0'),
    page: 'https://unsplash.com/photos/tF5W80fg4Zw',
    by: 'Jim Witkowski', profile: p('jcw'),
    alt: { en: 'Golden poppies carpeting the desert floor.', vi: 'Hoa anh túc vàng phủ kín nền sa mạc.' },
    cap: { en: 'Gold poppies, an early sign of the desert spring', vi: 'Hoa anh túc vàng, dấu hiệu sớm của mùa xuân sa mạc' },
    bg: '#b98a3a',
  },
  sky: {
    src: u('1679177641098-61dd569dac67'),
    page: 'https://unsplash.com/photos/vHzBfadNA7k',
    by: 'Luke Scarpino', profile: p('lrscarpino'),
    alt: { en: 'The mountain road up Mount Lemmon winding past rock spires under a blue sky.', vi: 'Con đường lên núi Mount Lemmon uốn quanh những cột đá dưới bầu trời xanh.' },
    cap: { en: 'The road up Mount Lemmon', vi: 'Con đường lên núi Mount Lemmon' },
    bg: '#8f969a',
  },
  banhmi: {
    src: u('1600454309261-3dc9b7597637'),
    page: 'https://unsplash.com/photos/pTcexK1TB98',
    by: 'Amy Tran', profile: p('minhanh258'),
    alt: { en: 'A bánh mì filled with pork, pickled vegetables and cilantro.', vi: 'Ổ bánh mì kẹp thịt, đồ chua và ngò.' },
    cap: { en: 'Bánh mì, a taste of home', vi: 'Bánh mì, hương vị quê nhà' },
    bg: '#a98a5e',
    focus: 'entropy',
  },
  light: {
    src: u('1762572809147-3a00b76ae37e'),
    page: 'https://unsplash.com/photos/qImL_EQ0ifI',
    by: 'Royce Fonseca', profile: p('casunshine0508'),
    alt: { en: 'Dusk over a wide desert valley, the sky fading from pink to lavender above distant mountains.', vi: 'Hoàng hôn trên thung lũng sa mạc, bầu trời chuyển từ hồng sang tím nhạt trên dãy núi xa.' },
    cap: { en: 'Pink turning to lavender at dusk', vi: 'Hồng chuyển sang tím nhạt lúc hoàng hôn' },
    bg: '#c7aeb4',
  },
  night: {
    src: u('1635658757083-3fba8a49fd60'),
    page: 'https://unsplash.com/photos/k6geL-CWp94',
    by: 'Dulcey Lima', profile: p('dulceylima'),
    alt: { en: 'Saguaros under a deep blue, star-filled night sky.', vi: 'Những cây saguaro dưới bầu trời đêm xanh thẫm đầy sao.' },
    cap: { en: 'Saguaros under a moonless sky', vi: 'Saguaro dưới bầu trời đêm không trăng' },
    bg: '#1b2440',
    focus: 'top',
  },
} satisfies Record<string, Photo>;
