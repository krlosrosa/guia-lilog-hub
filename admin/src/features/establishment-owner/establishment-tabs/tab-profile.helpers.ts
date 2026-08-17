export function normalizeCepDigits(cep: string): string {
  return cep.replace(/\D/g, '').slice(0, 8);
}

export function buildAddressQuery(
  cep: string,
  street: string,
  number: string,
  neighborhood: string,
  addressCity: string,
  addressState: string,
): string | undefined {
  const normalizedCep = normalizeCepDigits(cep);
  const streetTrim = street.trim();
  const numberTrim = number.trim();
  const neighborhoodTrim = neighborhood.trim();
  const cityTrim = addressCity.trim();
  const stateTrim = addressState.trim();

  if (streetTrim && numberTrim && cityTrim && stateTrim) {
    const parts = [streetTrim, numberTrim];
    if (neighborhoodTrim) {
      parts.push(neighborhoodTrim);
    }
    parts.push(cityTrim, stateTrim);
    return parts.join(', ');
  }

  if (streetTrim && neighborhoodTrim && cityTrim && stateTrim) {
    return [streetTrim, neighborhoodTrim, cityTrim, stateTrim].join(', ');
  }

  if (neighborhoodTrim && cityTrim && stateTrim) {
    return [neighborhoodTrim, cityTrim, stateTrim].join(', ');
  }

  if (normalizedCep.length === 8 && cityTrim && stateTrim) {
    return `${normalizedCep.slice(0, 5)}-${normalizedCep.slice(5)}, ${cityTrim}, ${stateTrim}`;
  }

  return undefined;
}

export function shouldUseCepCentroidFallback(
  street: string,
  neighborhood: string,
  number: string,
): boolean {
  const hasStreetContext =
    street.trim().length > 0 || neighborhood.trim().length > 0;
  const hasNumber = number.trim().length > 0;

  return !hasStreetContext && !hasNumber;
}
