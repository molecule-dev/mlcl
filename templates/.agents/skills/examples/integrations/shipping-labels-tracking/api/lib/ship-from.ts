/**
 * The address parcels ship FROM — the merchant's warehouse, read from env.
 *
 * The origin is a server-side setting, never a field the client sends: it
 * decides what the label says and who pays for returns. A marketplace with one
 * origin per seller would load the seller's stored address here instead.
 */
import type { ShippingAddress } from '@molecule/api-shipping'

export function shipFromAddress(): ShippingAddress {
  const street1 = process.env.SHIP_FROM_STREET1
  const city = process.env.SHIP_FROM_CITY
  const postalCode = process.env.SHIP_FROM_POSTAL_CODE
  const country = process.env.SHIP_FROM_COUNTRY
  if (!street1 || !city || !postalCode || !country) {
    throw new Error(
      'Ship-from address is not configured: set SHIP_FROM_STREET1, SHIP_FROM_CITY, SHIP_FROM_POSTAL_CODE and SHIP_FROM_COUNTRY.',
    )
  }
  return {
    name: process.env.SHIP_FROM_NAME,
    company: process.env.SHIP_FROM_COMPANY,
    street1,
    street2: process.env.SHIP_FROM_STREET2,
    city,
    state: process.env.SHIP_FROM_STATE,
    postalCode,
    country: country.toUpperCase(),
    // Most carriers require a sender phone number on the label.
    phone: process.env.SHIP_FROM_PHONE,
    email: process.env.SHIP_FROM_EMAIL,
  }
}
