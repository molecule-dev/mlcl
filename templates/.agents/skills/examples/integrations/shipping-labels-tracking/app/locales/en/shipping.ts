/**
 * English strings for the shipping screens (`shipping.*` keys). Each key is also
 * passed inline as `defaultValue`; register this file with your app's i18n setup
 * to translate it.
 */
export const shipping = {
  page: {
    title: 'Shipping',
    description: 'Compare carrier rates, buy a label and track the parcel.',
  },
  address: {
    name: 'Recipient name',
    street1: 'Street address',
    street2: 'Apartment, suite (optional)',
    city: 'City',
    state: 'State / region',
    postalCode: 'Postal code',
    country: 'Country (2-letter code)',
    phone: 'Phone (optional)',
  },
  parcel: {
    length: 'Length',
    width: 'Width',
    height: 'Height',
    distanceUnit: 'Size unit',
    weight: 'Weight',
    massUnit: 'Weight unit',
  },
  units: {
    in: 'inches',
    cm: 'centimeters',
    lb: 'pounds',
    oz: 'ounces',
    kg: 'kilograms',
    g: 'grams',
  },
  quote: {
    heading: 'Where is it going?',
    parcel: 'Parcel',
    submit: 'Get rates',
    loading: 'Getting rates…',
    failed: 'Could not get rates.',
    purchased: 'Label bought. Download it below.',
    purchaseFailed: 'Could not buy the label.',
  },
  rates: {
    heading: 'Choose a rate',
    days: '{{count}} business days',
    buy: 'Buy label',
    buying: 'Buying…',
  },
  status: {
    quoted: 'Quoted',
    purchasing: 'Buying label…',
    purchased: 'Label bought',
    voided: 'Voided',
  },
  list: {
    heading: 'Your shipments',
    empty: 'No labels bought yet.',
    downloadLabel: 'Download label',
    track: 'Track',
    void: 'Void label',
    loadFailed: 'Could not load your shipments.',
    labelFailed: 'Could not download the label.',
    voidFailed: 'Could not void the label.',
  },
  tracking: {
    loading: 'Checking with the carrier…',
    refresh: 'Refresh',
    failed: 'Tracking is not available right now. Try again later.',
    eta: 'Estimated delivery: {{date}}',
    noEvents: 'The carrier has not scanned this parcel yet.',
    preTransit: 'Label created',
    inTransit: 'In transit',
    outForDelivery: 'Out for delivery',
    delivered: 'Delivered',
    pickup: 'Ready for pickup',
    returned: 'Returning to sender',
    failure: 'Delivery problem',
    unknown: 'No updates yet',
  },
}
