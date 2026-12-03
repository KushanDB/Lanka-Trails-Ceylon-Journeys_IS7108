// Validation for destinations and packages (admin create / update).
// PUT replaces the whole record, so create and update use the same rules.

const { createErrors, isNonEmptyString, toPositiveInt, isBooleanLike, optionalText } = require('./common');
const { toCents } = require('../utils/money');

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;           // e.g. nuwara-eliya
const CODE_PATTERN = /^[A-Z0-9-]{3,30}$/;                   // e.g. PKG-SIG-2D, SVC-SIG-2D
const MAX_TRAVELLERS_LIMIT = 100;                           // same limit as the SOAP service

function checkOptionalText(errors, field, value, maxLength) {
  if (value !== undefined && value !== null && (typeof value !== 'string' || value.length > maxLength)) {
    errors.add(field, `${field} must be text of at most ${maxLength} characters.`);
  }
}

function validateDestination(body = {}) {
  const errors = createErrors();
  const b = body;

  if (!isNonEmptyString(b.name, 100)) errors.add('name', 'Name is required (max 100 characters).');
  if (typeof b.slug !== 'string' || !SLUG_PATTERN.test(b.slug) || b.slug.length > 100) {
    errors.add('slug', 'Slug must use lowercase letters, numbers and single hyphens, e.g. "nuwara-eliya".');
  }
  if (!isNonEmptyString(b.district, 100)) errors.add('district', 'District is required (max 100 characters).');
  if (!isNonEmptyString(b.shortDescription, 255)) errors.add('shortDescription', 'Short description is required (max 255 characters).');
  if (!isNonEmptyString(b.description, 10000)) errors.add('description', 'Description is required.');
  checkOptionalText(errors, 'highlights', b.highlights, 5000);
  checkOptionalText(errors, 'imageUrl', b.imageUrl, 255);
  if (b.isActive !== undefined && !isBooleanLike(b.isActive)) errors.add('isActive', 'isActive must be true or false.');
  errors.throwIfAny();

  return {
    name: b.name.trim(),
    slug: b.slug,
    district: b.district.trim(),
    shortDescription: b.shortDescription.trim(),
    description: b.description.trim(),
    highlights: optionalText(b.highlights),
    imageUrl: optionalText(b.imageUrl),
    isActive: b.isActive === undefined ? true : b.isActive,
  };
}

function validatePackage(body = {}) {
  const errors = createErrors();
  const b = body;

  if (typeof b.packageCode !== 'string' || !CODE_PATTERN.test(b.packageCode)) {
    errors.add('packageCode', 'Package code must be 3-30 capital letters, digits or hyphens, e.g. "PKG-SIG-2D".');
  }
  if (!isNonEmptyString(b.name, 150)) errors.add('name', 'Name is required (max 150 characters).');
  if (!isNonEmptyString(b.description, 10000)) errors.add('description', 'Description is required.');

  const durationDays = toPositiveInt(b.durationDays);
  if (durationDays === null || durationDays > 60) errors.add('durationDays', 'Duration must be a whole number of days from 1 to 60.');

  const basePriceCents = b.basePrice === undefined || b.basePrice === null ? null : toCents(b.basePrice);
  if (basePriceCents === null || basePriceCents > 999999999) {
    errors.add('basePrice', 'Base price must be a positive amount with at most 2 decimals.');
  }
  if (b.currency !== undefined && b.currency !== 'LKR') errors.add('currency', 'Only LKR is supported.');

  const maxTravellers = toPositiveInt(b.maxTravellers);
  if (maxTravellers === null || maxTravellers > MAX_TRAVELLERS_LIMIT) {
    errors.add('maxTravellers', `Maximum travellers must be a whole number from 1 to ${MAX_TRAVELLERS_LIMIT}.`);
  }
  if (!isNonEmptyString(b.itinerary, 10000)) errors.add('itinerary', 'Itinerary is required (one day per line).');
  checkOptionalText(errors, 'includedItems', b.includedItems, 5000);
  checkOptionalText(errors, 'excludedItems', b.excludedItems, 5000);
  checkOptionalText(errors, 'imageUrl', b.imageUrl, 255);
  if (typeof b.partnerServiceCode !== 'string' || !CODE_PATTERN.test(b.partnerServiceCode)) {
    errors.add('partnerServiceCode', 'Partner service code must be 3-30 capital letters, digits or hyphens, e.g. "SVC-SIG-2D".');
  }

  // destinationIds: a non-empty list of positive whole numbers, no duplicates
  let destinationIds = [];
  if (!Array.isArray(b.destinationIds) || b.destinationIds.length === 0) {
    errors.add('destinationIds', 'Choose at least one destination.');
  } else {
    destinationIds = b.destinationIds.map(toPositiveInt);
    if (destinationIds.includes(null)) errors.add('destinationIds', 'Destination IDs must be positive whole numbers.');
    destinationIds = [...new Set(destinationIds)];
  }
  if (b.isActive !== undefined && !isBooleanLike(b.isActive)) errors.add('isActive', 'isActive must be true or false.');
  errors.throwIfAny();

  return {
    packageCode: b.packageCode,
    name: b.name.trim(),
    description: b.description.trim(),
    durationDays,
    basePriceCents,
    currency: 'LKR',
    maxTravellers,
    itinerary: b.itinerary.trim(),
    includedItems: optionalText(b.includedItems),
    excludedItems: optionalText(b.excludedItems),
    imageUrl: optionalText(b.imageUrl),
    partnerServiceCode: b.partnerServiceCode,
    destinationIds,
    isActive: b.isActive === undefined ? true : b.isActive,
  };
}

// PATCH /:id/status   body: { "isActive": true | false }
function validateStatusToggle(body = {}) {
  const errors = createErrors();
  if (!isBooleanLike(body.isActive)) errors.add('isActive', 'isActive must be true or false.');
  errors.throwIfAny();
  return body.isActive;
}

// GET /packages?q=&destinationId=&minPrice=&maxPrice=&maxDays=
function validatePackageQuery(query = {}) {
  const errors = createErrors();
  const filters = { q: optionalText(query.q), destinationId: null, minPriceCents: null, maxPriceCents: null, maxDays: null };

  if (filters.q && filters.q.length > 100) errors.add('q', 'Search text is too long (max 100 characters).');
  if (query.destinationId !== undefined) {
    filters.destinationId = toPositiveInt(query.destinationId);
    if (filters.destinationId === null) errors.add('destinationId', 'destinationId must be a positive whole number.');
  }
  for (const [name, key] of [['minPrice', 'minPriceCents'], ['maxPrice', 'maxPriceCents']]) {
    if (query[name] !== undefined) {
      filters[key] = toCents(query[name]);
      if (filters[key] === null) errors.add(name, `${name} must be an amount, e.g. 25000.`);
    }
  }
  if (query.maxDays !== undefined) {
    filters.maxDays = toPositiveInt(query.maxDays);
    if (filters.maxDays === null) errors.add('maxDays', 'maxDays must be a positive whole number.');
  }
  errors.throwIfAny();
  return filters;
}

module.exports = { validateDestination, validatePackage, validateStatusToggle, validatePackageQuery };
