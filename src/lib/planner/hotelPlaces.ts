// Where each hotel (and the venue) is, for the map on the Hotels tab. A hotel is matched to its place by a word in its
// name, so renaming a row in the sheet doesn't lose the pin. Addresses come from the hotels' own pages.
// lat/lng are filled in only where a page gave them; for the others the map looks the address up when it opens
// (and remembers the answer on that phone). A hotel with no match here simply has no pin.
export type Place = { key: string; match: RegExp; address: string; lat?: number; lng?: number; source?: string };

export const VENUE: Place = { key: 'venue', match: /^$/, address: '9800 N Oracle Rd, Tucson, AZ 85704' };

export const PLACES: Place[] = [
  { key: 'conquistador', match: /conquistador/i, address: '10000 N Oracle Rd, Tucson, AZ 85704' },
  { key: 'holiday', match: /holiday inn/i, address: '11075 N Oracle Rd, Oro Valley, AZ 85737', lat: 32.40798, lng: -110.94717, source: 'tripster.com' },
  { key: 'fairfield', match: /fairfield/i, address: '10150 N Oracle Rd, Oro Valley, AZ 85737', lat: 32.390465, lng: -110.96291, source: 'hotelguides.com' },
  { key: 'ac', match: /\bac hotel/i, address: '151 E Broadway Blvd, Tucson, AZ 85701', lat: 32.221308, lng: -110.967489, source: 'marriott.com' },
  { key: 'hampton', match: /hampton/i, address: '6971 S Tucson Blvd, Tucson, AZ 85756' },
  { key: 'westward', match: /westward look/i, address: '245 E Ina Rd, Tucson, AZ 85704' },
];

export const placeFor = (hotelName: string) => PLACES.find((p) => p.match.test(hotelName));
